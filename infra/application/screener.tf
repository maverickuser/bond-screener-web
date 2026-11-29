# The origin secret that data-processing-service creates (its LLD 20.10). The parameter holds only
# the newest generation; the read function accepts the old and the new value during a rotation, so
# CloudFront always sends the parameter's single value as it is.
data "aws_ssm_parameter" "screener_origin_secret" {
  name            = var.screener_origin_secret_parameter
  with_decryption = true
}

locals {
  screener_origin_id = "screener-api"

  # Secret: it exists only in this root's state and the CloudFront origin configuration. The
  # provider already marks the value sensitive; sensitive() keeps it so if that ever changes. Never
  # reference this local from an output, a resource name, a tag or a description (tested by the
  # outputs run in tests/site.tftest.hcl).
  screener_origin_secret = sensitive(data.aws_ssm_parameter.screener_origin_secret.value)
}

# Screener responses: the API sends `public, max-age=60`; the full query string is the key, so every
# canonical query is cached for 60 s. No header or cookie is in the key or forwarded.
resource "aws_cloudfront_cache_policy" "screener" {
  name        = "bond-screener-web-screener"
  comment     = "Screener API: 60 s, every query string in the key, no headers or cookies"
  min_ttl     = 0
  default_ttl = 60
  max_ttl     = 60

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
      query_string_behavior = "all"
    }
  }
}

# HSTS and nosniff only, without overriding the API's own headers (its CSP is default-src 'none').
# No CSP and no CORS: the API is same-origin.
resource "aws_cloudfront_response_headers_policy" "screener" {
  name    = "bond-screener-web-screener"
  comment = "Screener API: HSTS and nosniff only, origin headers kept (LLD 8)"

  security_headers_config {
    strict_transport_security {
      access_control_max_age_sec = 31536000
      include_subdomains         = true
      preload                    = false
      override                   = false
    }
    content_type_options {
      override = false
    }
  }
}
