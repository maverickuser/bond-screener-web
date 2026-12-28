# Static files: min TTL 0 so `no-cache` on index.html is honoured; nothing from the request in the key.
resource "aws_cloudfront_cache_policy" "site" {
  name        = "bond-screener-web-site"
  comment     = "Static site: Cache-Control from the upload, no query strings, headers or cookies"
  min_ttl     = 0
  default_ttl = 86400
  max_ttl     = 31536000

  parameters_in_cache_key_and_forwarded_to_origin {
    enable_accept_encoding_gzip   = true
    enable_accept_encoding_brotli = true

    cookies_config {
      cookie_behavior = "none"
    }
    headers_config {
      header_behavior = "none"
    }
    query_strings_config {
      query_string_behavior = "none"
    }
  }
}

# The headers of LLD section 6, read from site-headers.json: the same file sets the headers of
# `vite preview` (vite.config.ts), so the Playwright suite (I-WEB-13) runs the built site under
# exactly these headers. connect-src is 'self' only because the API is same-origin.
locals {
  site_headers = jsondecode(file("${path.module}/site-headers.json"))
  site_hsts    = local.site_headers["Strict-Transport-Security"]
}

resource "aws_cloudfront_response_headers_policy" "site" {
  name    = "bond-screener-web-site"
  comment = "CSP and security headers of the site (LLD 6)"

  security_headers_config {
    content_security_policy {
      content_security_policy = local.site_headers["Content-Security-Policy"]
      override                = true
    }
    strict_transport_security {
      access_control_max_age_sec = tonumber(regex("^max-age=([0-9]+)", local.site_hsts)[0])
      include_subdomains         = strcontains(local.site_hsts, "; includeSubDomains")
      preload                    = strcontains(local.site_hsts, "; preload")
      override                   = true
    }
    content_type_options {
      override = true
    }
    referrer_policy {
      referrer_policy = local.site_headers["Referrer-Policy"]
      override        = true
    }
    frame_options {
      frame_option = local.site_headers["X-Frame-Options"]
      override     = true
    }
  }

  lifecycle {
    # Every header in the file must be one this policy sends, written as CloudFront sends it, so
    # the headers the tests serve cannot drift from production.
    precondition {
      condition = (
        sort(keys(local.site_headers)) == sort(["Content-Security-Policy", "Strict-Transport-Security", "X-Content-Type-Options", "Referrer-Policy", "X-Frame-Options"]) &&
        local.site_headers["X-Content-Type-Options"] == "nosniff" &&
        can(regex("^max-age=[0-9]+(; includeSubDomains)?(; preload)?$", local.site_hsts))
      )
      error_message = "site-headers.json must hold exactly the five headers of LLD 6, with X-Content-Type-Options nosniff and HSTS as max-age=N[; includeSubDomains][; preload]."
    }
  }
}

# The site distribution, with the /v1/screener/* behaviour to data-processing-service's API.
# Access logs are set up in access-logs.tf, without viewer addresses. No web ACL (AWS WAF deferred, tech debt).
# The plan shows the screener origin's custom header as (sensitive value): it is the origin secret.
resource "aws_cloudfront_distribution" "site" {
  enabled             = true
  comment             = "bond-screener-web"
  aliases             = [var.domain_name]
  default_root_object = "index.html"
  http_version        = "http2and3"
  is_ipv6_enabled     = true
  price_class         = "PriceClass_All"

  origin {
    origin_id                = local.site_origin_id
    domain_name              = aws_s3_bucket.site.bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.site.id
  }

  origin {
    origin_id   = local.screener_origin_id
    domain_name = var.api_domain_name

    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
      origin_read_timeout    = 30
    }

    # data-processing-service answers /v1/screener/* only when this header holds an accepted value.
    custom_header {
      name  = "X-Screener-Origin-Secret"
      value = local.screener_origin_secret
    }
  }

  default_cache_behavior {
    target_origin_id           = local.site_origin_id
    allowed_methods            = ["GET", "HEAD"]
    cached_methods             = ["GET", "HEAD"]
    viewer_protocol_policy     = "redirect-to-https"
    compress                   = true
    cache_policy_id            = aws_cloudfront_cache_policy.site.id
    response_headers_policy_id = aws_cloudfront_response_headers_policy.site.id
  }

  # No origin request policy: CloudFront sends the origin's domain as Host and no viewer header or
  # cookie; the cache policy forwards the query string.
  ordered_cache_behavior {
    path_pattern               = "/v1/screener/*"
    target_origin_id           = local.screener_origin_id
    allowed_methods            = ["GET", "HEAD"]
    cached_methods             = ["GET", "HEAD"]
    viewer_protocol_policy     = "redirect-to-https"
    compress                   = true
    cache_policy_id            = aws_cloudfront_cache_policy.screener.id
    response_headers_policy_id = aws_cloudfront_response_headers_policy.screener.id
  }

  # A refused or failed call is never served from the cache, and the origin's body passes through
  # unchanged: no response_page_path or response_code.
  dynamic "custom_error_response" {
    for_each = toset(local.uncached_error_codes)
    content {
      error_code            = custom_error_response.value
      error_caching_min_ttl = 0
    }
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.site.certificate_arn
    minimum_protocol_version = "TLSv1.2_2021"
    ssl_support_method       = "sni-only"
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }
}

locals {
  # 403 and every 5xx CloudFront can cache (LLD 8).
  uncached_error_codes = [403, 500, 501, 502, 503, 504]
}

# The site's public name. No overwrite: an existing record of this name stops the apply.
resource "aws_route53_record" "site" {
  for_each        = toset(["A", "AAAA"])
  zone_id         = var.hosted_zone_id
  name            = var.domain_name
  type            = each.key
  allow_overwrite = false

  alias {
    name                   = aws_cloudfront_distribution.site.domain_name
    zone_id                = aws_cloudfront_distribution.site.hosted_zone_id
    evaluate_target_health = false
  }
}
