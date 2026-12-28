# Mocked: no AWS credentials and no network calls to AWS. Plans only (LLD 8, I-INF-01 to I-INF-05).
# The SSM value below is a test string, never a real secret.
mock_provider "aws" {
  override_during = plan

  mock_data "aws_caller_identity" {
    defaults = { account_id = "123456789012" }
  }
  mock_data "aws_ssm_parameter" {
    defaults = { value = "test-origin-secret-not-a-secret" }
  }
  mock_resource "aws_s3_bucket" {
    defaults = {
      id                          = "bond-screener-web-site-123456789012"
      arn                         = "arn:aws:s3:::bond-screener-web-site-123456789012"
      bucket_regional_domain_name = "bond-screener-web-site-123456789012.s3.ap-south-1.amazonaws.com"
    }
  }
  mock_resource "aws_cloudfront_origin_access_control" {
    defaults = { id = "E2OACSITE00001" }
  }
  mock_resource "aws_cloudfront_cache_policy" {
    defaults = { id = "11111111-1111-1111-1111-111111111111" }
  }
  mock_resource "aws_cloudfront_response_headers_policy" {
    defaults = { id = "22222222-2222-2222-2222-222222222222" }
  }
  mock_resource "aws_cloudfront_distribution" {
    defaults = {
      id             = "E1DISTRIBUTION"
      arn            = "arn:aws:cloudfront::123456789012:distribution/E1DISTRIBUTION"
      domain_name    = "d111111abcdef8.cloudfront.net"
      hosted_zone_id = "Z2FDTNDATAQYW2"
    }
  }
  mock_resource "aws_route53_record" {
    defaults = { fqdn = "_validation.bonds.kagent.app" }
  }
  # A certificate created through the default provider would carry this region and fail the tests.
  mock_resource "aws_acm_certificate" {
    defaults = {
      arn = "arn:aws:acm:ap-south-1:123456789012:certificate/wrong-region"
      domain_validation_options = [{
        domain_name           = "bonds.kagent.app"
        resource_record_name  = "_wrong.bonds.kagent.app"
        resource_record_type  = "CNAME"
        resource_record_value = "_wrong.acm-validations.aws"
      }]
    }
  }
  # certificate_arn is set by the configuration, so only the computed id tells the providers apart.
  mock_resource "aws_acm_certificate_validation" {
    defaults = { id = "wrong-region" }
  }
  # The topic and the alarm belong in us-east-1; these ARNs fail the tests if they are not.
  mock_resource "aws_sns_topic" {
    defaults = { arn = "arn:aws:sns:ap-south-1:123456789012:wrong-region" }
  }
  mock_resource "aws_sns_topic_subscription" {
    defaults = { arn = "arn:aws:sns:ap-south-1:123456789012:wrong-region:subscription" }
  }
  mock_resource "aws_cloudwatch_metric_alarm" {
    defaults = { arn = "arn:aws:cloudwatch:ap-south-1:123456789012:alarm:wrong-region" }
  }
}

mock_provider "aws" {
  alias           = "us_east_1"
  override_during = plan

  mock_resource "aws_acm_certificate" {
    defaults = {
      arn = "arn:aws:acm:us-east-1:123456789012:certificate/00000000-0000-0000-0000-000000000000"
      domain_validation_options = [{
        domain_name           = "bonds.kagent.app"
        resource_record_name  = "_validation.bonds.kagent.app"
        resource_record_type  = "CNAME"
        resource_record_value = "_validation.acm-validations.aws"
      }]
    }
  }
  mock_resource "aws_acm_certificate_validation" {
    defaults = { id = "us-east-1-validation" }
  }
  mock_resource "aws_sns_topic" {
    defaults = { arn = "arn:aws:sns:us-east-1:123456789012:bond-screener-web-alarms" }
  }
  mock_resource "aws_sns_topic_subscription" {
    defaults = { arn = "arn:aws:sns:us-east-1:123456789012:bond-screener-web-alarms:subscription" }
  }
  mock_resource "aws_cloudwatch_metric_alarm" {
    defaults = { arn = "arn:aws:cloudwatch:us-east-1:123456789012:alarm:bond-screener-web-cloudfront-5xx" }
  }
}

# The screener policies get their own ids, so the tests can tell the behaviours' policies apart.
override_resource {
  target          = aws_cloudfront_cache_policy.screener
  override_during = plan
  values          = { id = "33333333-3333-3333-3333-333333333333" }
}

override_resource {
  target          = aws_cloudfront_response_headers_policy.screener
  override_during = plan
  values          = { id = "44444444-4444-4444-4444-444444444444" }
}

variables {
  hosted_zone_id = "Z0123456789ABC"
}

run "i_inf_01_site_bucket_is_private_owner_enforced_and_encrypted" {
  command = plan

  assert {
    condition     = aws_s3_bucket.site.bucket == "bond-screener-web-site-123456789012" && aws_s3_bucket.site.force_destroy
    error_message = "The site bucket is named after the account and holds only rebuildable output."
  }

  assert {
    condition = (
      aws_s3_bucket_public_access_block.site.block_public_acls &&
      aws_s3_bucket_public_access_block.site.block_public_policy &&
      aws_s3_bucket_public_access_block.site.ignore_public_acls &&
      aws_s3_bucket_public_access_block.site.restrict_public_buckets
    )
    error_message = "All public access to the site bucket is blocked."
  }

  assert {
    condition     = one(aws_s3_bucket_ownership_controls.site.rule).object_ownership == "BucketOwnerEnforced"
    error_message = "The bucket owner owns every object; ACLs are disabled."
  }

  assert {
    condition = alltrue([for rule in aws_s3_bucket_server_side_encryption_configuration.site.rule :
    one(rule.apply_server_side_encryption_by_default).sse_algorithm == "AES256"])
    error_message = "Objects are encrypted with SSE-S3."
  }
}

run "i_inf_01_policy_lets_only_this_distribution_get_and_list" {
  command = plan

  assert {
    condition = (
      aws_cloudfront_origin_access_control.site.origin_access_control_origin_type == "s3" &&
      aws_cloudfront_origin_access_control.site.signing_protocol == "sigv4" &&
      aws_cloudfront_origin_access_control.site.signing_behavior == "always"
    )
    error_message = "CloudFront signs every request to the bucket with SigV4."
  }

  assert {
    condition = (
      [for s in jsondecode(aws_s3_bucket_policy.site.policy).Statement : [s.Effect, s.Action, s.Resource]] ==
      [
        ["Allow", "s3:GetObject", "arn:aws:s3:::bond-screener-web-site-123456789012/*"],
        ["Allow", "s3:ListBucket", "arn:aws:s3:::bond-screener-web-site-123456789012"],
      ]
    )
    error_message = "The policy allows only s3:GetObject on the objects and s3:ListBucket on the bucket."
  }

  assert {
    condition = alltrue([for s in jsondecode(aws_s3_bucket_policy.site.policy).Statement : (
      s.Principal == { Service = "cloudfront.amazonaws.com" } &&
      s.Condition == { StringEquals = { "AWS:SourceArn" = "arn:aws:cloudfront::123456789012:distribution/E1DISTRIBUTION" } }
    )])
    error_message = "Every grant is for CloudFront and only for this distribution's ARN."
  }
}

run "i_inf_02_viewer_side_uses_the_us_east_1_certificate" {
  command = plan

  assert {
    condition     = aws_cloudfront_distribution.site.aliases == toset(["bonds.kagent.app"])
    error_message = "The distribution answers for bonds.kagent.app."
  }

  assert {
    condition = (
      aws_acm_certificate.site.domain_name == "bonds.kagent.app" &&
      aws_acm_certificate.site.validation_method == "DNS" &&
      startswith(aws_acm_certificate.site.arn, "arn:aws:acm:us-east-1:")
    )
    error_message = "The certificate for bonds.kagent.app is DNS-validated and created by the us-east-1 provider."
  }

  assert {
    condition = (
      one(aws_cloudfront_distribution.site.viewer_certificate).acm_certificate_arn == "arn:aws:acm:us-east-1:123456789012:certificate/00000000-0000-0000-0000-000000000000" &&
      one(aws_cloudfront_distribution.site.viewer_certificate).minimum_protocol_version == "TLSv1.2_2021" &&
      one(aws_cloudfront_distribution.site.viewer_certificate).ssl_support_method == "sni-only"
    )
    error_message = "The viewer certificate is the validated us-east-1 certificate with TLSv1.2_2021 and SNI."
  }

  assert {
    condition = (
      aws_cloudfront_distribution.site.enabled &&
      aws_cloudfront_distribution.site.price_class == "PriceClass_All" &&
      aws_cloudfront_distribution.site.http_version == "http2and3" &&
      aws_cloudfront_distribution.site.is_ipv6_enabled &&
      aws_cloudfront_distribution.site.default_root_object == "index.html"
    )
    error_message = "PriceClass_All, HTTP/2 and HTTP/3, IPv6 and index.html as the root object."
  }

  assert {
    condition = (
      aws_cloudfront_distribution.site.web_acl_id == null &&
      length(aws_cloudfront_distribution.site.logging_config) == 0
    )
    error_message = "No web ACL (AWS WAF deferred) and no legacy logging, which records every field (see I-INF-07)."
  }
}

run "i_inf_02_default_behaviour_reads_the_bucket_through_oac_with_the_site_cache_policy" {
  command = plan

  assert {
    condition = [for o in aws_cloudfront_distribution.site.origin : [o.domain_name, o.origin_access_control_id, length(o.custom_header)] if o.origin_id == "site"] == [
      ["bond-screener-web-site-123456789012.s3.ap-south-1.amazonaws.com", "E2OACSITE00001", 0]
    ]
    error_message = "The site origin is the site bucket, read through the origin access control, with no custom header."
  }

  assert {
    condition = (
      one(aws_cloudfront_distribution.site.default_cache_behavior).target_origin_id == "site" &&
      one(aws_cloudfront_distribution.site.default_cache_behavior).allowed_methods == toset(["GET", "HEAD"]) &&
      one(aws_cloudfront_distribution.site.default_cache_behavior).cached_methods == toset(["GET", "HEAD"]) &&
      one(aws_cloudfront_distribution.site.default_cache_behavior).viewer_protocol_policy == "redirect-to-https" &&
      one(aws_cloudfront_distribution.site.default_cache_behavior).compress &&
      one(aws_cloudfront_distribution.site.default_cache_behavior).cache_policy_id == "11111111-1111-1111-1111-111111111111" &&
      one(aws_cloudfront_distribution.site.default_cache_behavior).response_headers_policy_id == "22222222-2222-2222-2222-222222222222"
    )
    error_message = "The default behaviour serves the site origin over HTTPS, GET and HEAD only, compressed, with the site policies."
  }

  assert {
    condition = (
      aws_cloudfront_cache_policy.site.min_ttl == 0 &&
      aws_cloudfront_cache_policy.site.default_ttl == 86400 &&
      aws_cloudfront_cache_policy.site.max_ttl == 31536000
    )
    error_message = "Min TTL 0 so no-cache on index.html is honoured; default one day, max one year."
  }

  assert {
    condition = alltrue([for p in aws_cloudfront_cache_policy.site.parameters_in_cache_key_and_forwarded_to_origin : (
      p.enable_accept_encoding_gzip && p.enable_accept_encoding_brotli &&
      one(p.query_strings_config).query_string_behavior == "none" &&
      one(p.headers_config).header_behavior == "none" &&
      one(p.cookies_config).cookie_behavior == "none"
    )])
    error_message = "No query string, header or cookie is in the site cache key; gzip and Brotli are."
  }
}

run "i_inf_03_site_headers_policy_sets_exactly_the_lld_6_headers" {
  command = plan

  assert {
    condition = (
      one(one(aws_cloudfront_response_headers_policy.site.security_headers_config).content_security_policy).content_security_policy ==
      "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" &&
      one(one(aws_cloudfront_response_headers_policy.site.security_headers_config).content_security_policy).override
    )
    error_message = "The CSP is exactly LLD section 6, with connect-src 'self'."
  }

  assert {
    condition = (
      one(one(aws_cloudfront_response_headers_policy.site.security_headers_config).strict_transport_security).access_control_max_age_sec == 31536000 &&
      one(one(aws_cloudfront_response_headers_policy.site.security_headers_config).strict_transport_security).include_subdomains &&
      !one(one(aws_cloudfront_response_headers_policy.site.security_headers_config).strict_transport_security).preload
    )
    error_message = "HSTS is max-age=31536000; includeSubDomains, without preload."
  }

  assert {
    condition = (
      one(one(aws_cloudfront_response_headers_policy.site.security_headers_config).content_type_options).override &&
      one(one(aws_cloudfront_response_headers_policy.site.security_headers_config).referrer_policy).referrer_policy == "no-referrer" &&
      one(one(aws_cloudfront_response_headers_policy.site.security_headers_config).frame_options).frame_option == "DENY" &&
      length(one(aws_cloudfront_response_headers_policy.site.security_headers_config).xss_protection) == 0
    )
    error_message = "nosniff, Referrer-Policy no-referrer and X-Frame-Options DENY, and no other security header."
  }

  assert {
    condition = (
      length(aws_cloudfront_response_headers_policy.site.custom_headers_config) == 0 &&
      length(aws_cloudfront_response_headers_policy.site.cors_config) == 0
    )
    error_message = "No custom or CORS header: the API is same-origin."
  }
}

run "i_inf_04_alias_records_never_overwrite_and_only_validation_records_may" {
  command = plan

  assert {
    condition = keys(aws_route53_record.site) == ["A", "AAAA"] && alltrue([for type, r in aws_route53_record.site : (
      r.type == type && r.name == "bonds.kagent.app" && r.zone_id == "Z0123456789ABC" && !r.allow_overwrite &&
      one(r.alias).name == "d111111abcdef8.cloudfront.net" && one(r.alias).zone_id == "Z2FDTNDATAQYW2"
    )])
    error_message = "A and AAAA alias bonds.kagent.app to the distribution in the given zone, without overwrite."
  }

  assert {
    condition = keys(aws_route53_record.certificate_validation) == ["bonds.kagent.app"] && alltrue([for r in aws_route53_record.certificate_validation : (
      r.name == "_validation.bonds.kagent.app" && r.type == "CNAME" && r.records == toset(["_validation.acm-validations.aws"]) &&
      r.zone_id == "Z0123456789ABC" && r.allow_overwrite
    )])
    error_message = "The only overwriting records are the us-east-1 certificate's validation records."
  }

  assert {
    condition = (
      aws_acm_certificate_validation.site.certificate_arn == "arn:aws:acm:us-east-1:123456789012:certificate/00000000-0000-0000-0000-000000000000" &&
      aws_acm_certificate_validation.site.validation_record_fqdns == toset(["_validation.bonds.kagent.app"])
    )
    error_message = "The certificate is validated through its own records before CloudFront uses it."
  }

  assert {
    condition     = aws_acm_certificate_validation.site.id == "us-east-1-validation"
    error_message = "The certificate validation is created by the us-east-1 provider, where the certificate is."
  }
}

run "outputs_name_the_bucket_and_the_distribution" {
  command = plan

  assert {
    condition = (
      output.site_bucket_name == "bond-screener-web-site-123456789012" &&
      output.distribution_id == "E1DISTRIBUTION" &&
      output.distribution_domain_name == "d111111abcdef8.cloudfront.net"
    )
    error_message = "The outputs are site_bucket_name, distribution_id and distribution_domain_name."
  }

  # The origin secret must never reach an output: none of them may carry a sensitive value.
  assert {
    condition = (
      !issensitive(output.site_bucket_name) &&
      !issensitive(output.distribution_id) &&
      !issensitive(output.distribution_domain_name)
    )
    error_message = "No output is derived from the origin secret."
  }
}

run "a_hosted_zone_id_that_is_not_a_zone_id_is_refused" {
  command = plan
  variables {
    hosted_zone_id = "kagent.app"
  }
  expect_failures = [var.hosted_zone_id]
}

run "a_domain_name_that_is_not_a_dns_name_is_refused" {
  command = plan
  variables {
    domain_name = "https://bonds.kagent.app/"
  }
  expect_failures = [var.domain_name]
}

run "i_inf_02_screener_behaviour_is_the_only_ordered_behaviour_and_uses_the_screener_policies" {
  command = plan

  assert {
    condition = (
      length(aws_cloudfront_distribution.site.ordered_cache_behavior) == 1 &&
      aws_cloudfront_distribution.site.ordered_cache_behavior[0].path_pattern == "/v1/screener/*" &&
      aws_cloudfront_distribution.site.ordered_cache_behavior[0].target_origin_id == "screener-api"
    )
    error_message = "The first and only ordered behaviour sends /v1/screener/* to the screener-api origin."
  }

  assert {
    condition = (
      aws_cloudfront_distribution.site.ordered_cache_behavior[0].allowed_methods == toset(["GET", "HEAD"]) &&
      aws_cloudfront_distribution.site.ordered_cache_behavior[0].cached_methods == toset(["GET", "HEAD"]) &&
      aws_cloudfront_distribution.site.ordered_cache_behavior[0].viewer_protocol_policy == "redirect-to-https" &&
      aws_cloudfront_distribution.site.ordered_cache_behavior[0].compress
    )
    error_message = "The screener behaviour allows and caches GET and HEAD only, over HTTPS, compressed."
  }

  assert {
    condition = (
      aws_cloudfront_distribution.site.ordered_cache_behavior[0].cache_policy_id == "33333333-3333-3333-3333-333333333333" &&
      aws_cloudfront_distribution.site.ordered_cache_behavior[0].response_headers_policy_id == "44444444-4444-4444-4444-444444444444" &&
      coalesce(aws_cloudfront_distribution.site.ordered_cache_behavior[0].origin_request_policy_id, "none") == "none"
    )
    error_message = "The screener behaviour uses the screener cache and headers policies and no origin request policy."
  }

  assert {
    condition = (
      aws_cloudfront_cache_policy.screener.min_ttl == 0 &&
      aws_cloudfront_cache_policy.screener.default_ttl == 60 &&
      aws_cloudfront_cache_policy.screener.max_ttl == 60
    )
    error_message = "Screener responses are cached for at most 60 s, as the API's max-age=60."
  }

  assert {
    condition = alltrue([for p in aws_cloudfront_cache_policy.screener.parameters_in_cache_key_and_forwarded_to_origin : (
      p.enable_accept_encoding_gzip && p.enable_accept_encoding_brotli &&
      one(p.query_strings_config).query_string_behavior == "all" &&
      one(p.headers_config).header_behavior == "none" &&
      one(p.cookies_config).cookie_behavior == "none"
    )]) && length(aws_cloudfront_cache_policy.screener.parameters_in_cache_key_and_forwarded_to_origin) == 1
    error_message = "Every query string is in the screener cache key; no header or cookie is; gzip and Brotli are."
  }
}

run "i_inf_02_screener_origin_is_the_api_over_tls_1_2_with_the_origin_header_from_ssm" {
  command = plan

  assert {
    condition = (
      data.aws_ssm_parameter.screener_origin_secret.name == "/data-processing-service/screener-origin-secret" &&
      data.aws_ssm_parameter.screener_origin_secret.with_decryption
    )
    error_message = "The origin secret is read, decrypted, from data-processing-service's parameter."
  }

  assert {
    condition = [for o in aws_cloudfront_distribution.site.origin : [
      o.domain_name,
      one(o.custom_origin_config).origin_protocol_policy,
      one(o.custom_origin_config).origin_ssl_protocols,
      one(o.custom_origin_config).origin_read_timeout,
      one(o.custom_origin_config).https_port,
      coalesce(o.origin_access_control_id, "none"),
    ] if o.origin_id == "screener-api"] == [["processing.kagent.app", "https-only", toset(["TLSv1.2"]), 30, 443, "none"]]
    error_message = "The screener-api origin is processing.kagent.app over HTTPS only, TLSv1.2, read timeout 30 s."
  }

  assert {
    condition = (
      length(aws_cloudfront_distribution.site.origin) == 2 &&
      [for o in aws_cloudfront_distribution.site.origin : [for h in o.custom_header : h.name] if o.origin_id == "screener-api"] == [["X-Screener-Origin-Secret"]]
    )
    error_message = "Two origins; the screener origin sends exactly one custom header, X-Screener-Origin-Secret."
  }

  assert {
    condition = [for o in aws_cloudfront_distribution.site.origin : [for h in o.custom_header : nonsensitive(h.value)] if o.origin_id == "screener-api"] == [
      ["test-origin-secret-not-a-secret"]
    ]
    error_message = "The header value is the SSM parameter's value."
  }

  # The secret is marked sensitive, so the plan and the test output redact the origins.
  assert {
    condition     = issensitive(aws_cloudfront_distribution.site.origin) && issensitive(local.screener_origin_secret)
    error_message = "The origin secret and the origins holding it stay marked sensitive."
  }
}

run "i_inf_02_origin_header_follows_the_parameter_name_and_value" {
  command = plan
  variables {
    api_domain_name                  = "api.example.com"
    screener_origin_secret_parameter = "/test/rotated-origin-secret"
  }
  override_data {
    target = data.aws_ssm_parameter.screener_origin_secret
    values = { value = "rotated-test-value-not-a-secret" }
  }

  assert {
    condition = (
      data.aws_ssm_parameter.screener_origin_secret.name == "/test/rotated-origin-secret" &&
      [for o in aws_cloudfront_distribution.site.origin : [o.domain_name, [for h in o.custom_header : nonsensitive(h.value)]] if o.origin_id == "screener-api"] ==
      [["api.example.com", ["rotated-test-value-not-a-secret"]]]
    )
    error_message = "The origin and the header value come from the variables and the parameter, not from a constant."
  }
}

run "i_inf_02_error_responses_are_never_cached_and_never_replaced" {
  command = plan

  assert {
    condition     = sort([for r in aws_cloudfront_distribution.site.custom_error_response : tostring(r.error_code)]) == tolist(["403", "500", "501", "502", "503", "504"])
    error_message = "Error caching is set for 403 and every cacheable 5xx: 500, 501, 502, 503 and 504."
  }

  assert {
    condition = alltrue([for r in aws_cloudfront_distribution.site.custom_error_response : (
      r.error_caching_min_ttl == 0 &&
      coalesce(r.response_page_path, "none") == "none" &&
      coalesce(r.response_code, 0) == 0
    )])
    error_message = "Each error is cached for 0 s and passes the origin's body and status through unchanged."
  }
}

run "i_inf_03_screener_headers_policy_sets_only_hsts_and_nosniff_without_override" {
  command = plan

  assert {
    condition = (
      one(one(aws_cloudfront_response_headers_policy.screener.security_headers_config).strict_transport_security).access_control_max_age_sec == 31536000 &&
      one(one(aws_cloudfront_response_headers_policy.screener.security_headers_config).strict_transport_security).include_subdomains &&
      !one(one(aws_cloudfront_response_headers_policy.screener.security_headers_config).strict_transport_security).preload &&
      !one(one(aws_cloudfront_response_headers_policy.screener.security_headers_config).strict_transport_security).override &&
      length(one(aws_cloudfront_response_headers_policy.screener.security_headers_config).content_type_options) == 1 &&
      !one(one(aws_cloudfront_response_headers_policy.screener.security_headers_config).content_type_options).override
    )
    error_message = "HSTS max-age=31536000; includeSubDomains and nosniff, neither overriding the API's headers."
  }

  assert {
    condition = (
      length(one(aws_cloudfront_response_headers_policy.screener.security_headers_config).content_security_policy) == 0 &&
      length(one(aws_cloudfront_response_headers_policy.screener.security_headers_config).referrer_policy) == 0 &&
      length(one(aws_cloudfront_response_headers_policy.screener.security_headers_config).frame_options) == 0 &&
      length(one(aws_cloudfront_response_headers_policy.screener.security_headers_config).xss_protection) == 0 &&
      length(aws_cloudfront_response_headers_policy.screener.cors_config) == 0 &&
      length(aws_cloudfront_response_headers_policy.screener.custom_headers_config) == 0
    )
    error_message = "No CSP (the API sends its own), no other security header, no CORS and no custom header."
  }
}

run "i_inf_05_cloudfront_5xx_alarm_in_us_east_1_without_a_subscriber" {
  command = plan

  assert {
    condition = (
      startswith(aws_cloudwatch_metric_alarm.cloudfront_5xx.arn, "arn:aws:cloudwatch:us-east-1:") &&
      aws_sns_topic.alarms.arn == "arn:aws:sns:us-east-1:123456789012:bond-screener-web-alarms" &&
      aws_sns_topic.alarms.name == "bond-screener-web-alarms"
    )
    error_message = "The alarm and the bond-screener-web-alarms topic are created by the us-east-1 provider."
  }

  assert {
    condition = (
      aws_cloudwatch_metric_alarm.cloudfront_5xx.namespace == "AWS/CloudFront" &&
      aws_cloudwatch_metric_alarm.cloudfront_5xx.metric_name == "5xxErrorRate" &&
      aws_cloudwatch_metric_alarm.cloudfront_5xx.statistic == "Average" &&
      aws_cloudwatch_metric_alarm.cloudfront_5xx.period == 60 &&
      aws_cloudwatch_metric_alarm.cloudfront_5xx.evaluation_periods == 5 &&
      aws_cloudwatch_metric_alarm.cloudfront_5xx.datapoints_to_alarm == 5 &&
      aws_cloudwatch_metric_alarm.cloudfront_5xx.threshold == 1 &&
      aws_cloudwatch_metric_alarm.cloudfront_5xx.comparison_operator == "GreaterThanThreshold" &&
      aws_cloudwatch_metric_alarm.cloudfront_5xx.treat_missing_data == "notBreaching"
    )
    error_message = "5xxErrorRate, Average over 60 s, 5 of 5 datapoints above 1 percent, missing data not breaching."
  }

  assert {
    condition = (
      aws_cloudwatch_metric_alarm.cloudfront_5xx.dimensions == tomap({ DistributionId = "E1DISTRIBUTION", Region = "Global" }) &&
      aws_cloudwatch_metric_alarm.cloudfront_5xx.alarm_actions == toset(["arn:aws:sns:us-east-1:123456789012:bond-screener-web-alarms"]) &&
      aws_cloudwatch_metric_alarm.cloudfront_5xx.ok_actions == toset(["arn:aws:sns:us-east-1:123456789012:bond-screener-web-alarms"])
    )
    error_message = "The alarm watches this distribution's global metric and notifies the topic on alarm and on OK."
  }

  assert {
    condition     = strcontains(aws_cloudwatch_metric_alarm.cloudfront_5xx.alarm_description, "LLD section 9.4")
    error_message = "The alarm names its runbook."
  }

  assert {
    condition     = length(aws_sns_topic_subscription.alarm_email) == 0
    error_message = "Without alert_email the topic has no subscriber (the pilot)."
  }
}

run "i_inf_05_alert_email_adds_one_email_subscription_in_us_east_1" {
  command = plan
  variables {
    alert_email = "alerts@example.com"
  }

  assert {
    condition = length(aws_sns_topic_subscription.alarm_email) == 1 && (
      aws_sns_topic_subscription.alarm_email[0].protocol == "email" &&
      aws_sns_topic_subscription.alarm_email[0].endpoint == "alerts@example.com" &&
      aws_sns_topic_subscription.alarm_email[0].topic_arn == "arn:aws:sns:us-east-1:123456789012:bond-screener-web-alarms" &&
      startswith(aws_sns_topic_subscription.alarm_email[0].arn, "arn:aws:sns:us-east-1:")
    )
    error_message = "alert_email subscribes exactly one email address to the us-east-1 topic."
  }
}

run "an_alert_email_that_is_not_an_address_is_refused" {
  command = plan
  variables {
    alert_email = "not-an-address"
  }
  expect_failures = [var.alert_email]
}

run "an_origin_secret_parameter_that_is_not_a_parameter_name_is_refused" {
  command = plan
  variables {
    screener_origin_secret_parameter = "data-processing-service/screener-origin-secret"
  }
  expect_failures = [var.screener_origin_secret_parameter]
}

run "an_api_domain_name_that_is_not_a_dns_name_is_refused" {
  command = plan
  variables {
    api_domain_name = "https://processing.kagent.app"
  }
  expect_failures = [var.api_domain_name]
}

run "i_inf_07_access_logs_leave_out_the_viewer_address" {
  command = plan

  assert {
    condition = (
      length(aws_cloudwatch_log_delivery.access.record_fields) > 0 &&
      length(setintersection(aws_cloudwatch_log_delivery.access.record_fields, ["c-ip", "c-port", "x-forwarded-for", "cs(Cookie)"])) == 0
    )
    error_message = "Access logs select their fields, and none holds the viewer's address, port or cookies."
  }

  assert {
    condition = (
      aws_cloudwatch_log_group.access.name == "bond-screener-web-access" &&
      aws_cloudwatch_log_group.access.retention_in_days == 30 &&
      aws_cloudwatch_log_delivery_source.access.log_type == "ACCESS_LOGS" &&
      aws_cloudwatch_log_delivery_destination.access.output_format == "json"
    )
    error_message = "JSON access logs go to the log group, kept 30 days."
  }
}
