output "site_bucket_name" {
  description = "Bucket the deploy workflow uploads dist/ to."
  value       = aws_s3_bucket.site.bucket
}

output "distribution_id" {
  description = "Distribution the deploy workflow invalidates."
  value       = aws_cloudfront_distribution.site.id
}

output "distribution_domain_name" {
  description = "CloudFront domain the A and AAAA aliases point to."
  value       = aws_cloudfront_distribution.site.domain_name
}
