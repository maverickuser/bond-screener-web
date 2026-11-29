# Mocked: no AWS credentials and no network calls to AWS. Plans only (LLD 8, I-INF-01 to I-INF-04).
mock_provider "aws" {
  override_during = plan

  mock_data "aws_caller_identity" {
    defaults = { account_id = "123456789012" }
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
    error_message = "No web ACL (AWS WAF deferred) and no access logging (it would record IP addresses)."
  }
}

run "i_inf_02_default_behaviour_reads_the_bucket_through_oac_with_the_site_cache_policy" {
  command = plan

  assert {
    condition = alltrue([for o in aws_cloudfront_distribution.site.origin : (
      o.origin_id == "site" &&
      o.domain_name == "bond-screener-web-site-123456789012.s3.ap-south-1.amazonaws.com" &&
      o.origin_access_control_id == "E2OACSITE00001"
    )]) && length(aws_cloudfront_distribution.site.origin) == 1
    error_message = "The only origin is the site bucket, read through the origin access control."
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
