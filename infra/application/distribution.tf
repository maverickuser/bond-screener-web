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

# The headers of LLD section 6. connect-src is 'self' only because the API is same-origin.
resource "aws_cloudfront_response_headers_policy" "site" {
  name    = "bond-screener-web-site"
  comment = "CSP and security headers of the site (LLD 6)"

  security_headers_config {
    content_security_policy {
      content_security_policy = join("; ", [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self'",
        "font-src 'self'",
        "img-src 'self' data:",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'none'",
      ])
      override = true
    }
    strict_transport_security {
      access_control_max_age_sec = 31536000
      include_subdomains         = true
      preload                    = false
      override                   = true
    }
    content_type_options {
      override = true
    }
    referrer_policy {
      referrer_policy = "no-referrer"
      override        = true
    }
    frame_options {
      frame_option = "DENY"
      override     = true
    }
  }
}

# The site distribution. The /v1/screener/* origin and ordered behaviour join it as further
# `origin` and `ordered_cache_behavior` blocks (W15). No access logging (it would record IP
# addresses) and no web ACL (AWS WAF deferred, tech debt).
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

  default_cache_behavior {
    target_origin_id           = local.site_origin_id
    allowed_methods            = ["GET", "HEAD"]
    cached_methods             = ["GET", "HEAD"]
    viewer_protocol_policy     = "redirect-to-https"
    compress                   = true
    cache_policy_id            = aws_cloudfront_cache_policy.site.id
    response_headers_policy_id = aws_cloudfront_response_headers_policy.site.id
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
