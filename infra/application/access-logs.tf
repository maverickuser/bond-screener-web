# Access logs (decision 0044): standard logging v2 to a log group in us-east-1, the only region
# CloudWatch delivers CloudFront logs to (no cross-region delivery), from which
# data-processing-service's log forwarder sends them to HyperDX. The viewer's address is never
# logged: no c-ip, x-forwarded-for or cookie field is selected.
locals {
  # CloudFront delivery allows only word characters and hyphens in the group name.
  access_log_group_name = "bond-screener-web-access"
  access_log_fields = [
    "date",
    "time",
    "x-edge-location",
    "c-country",
    "cs-method",
    "cs(Host)",
    "cs-uri-stem",
    "cs-uri-query",
    "sc-status",
    "sc-bytes",
    "time-taken",
    "x-edge-result-type",
    "x-edge-detailed-result-type",
    "x-edge-request-id",
    "cs-protocol-version",
    "cs(Referer)",
    "cs(User-Agent)",
  ]
}

resource "aws_cloudwatch_log_group" "access" {
  provider = aws.us_east_1
  # Set, not only implied by the provider: state keeps a resource's region, so only this moves it.
  region            = "us-east-1"
  name              = local.access_log_group_name
  retention_in_days = 30
}

resource "aws_cloudwatch_log_resource_policy" "access" {
  provider    = aws.us_east_1
  region      = "us-east-1"
  policy_name = local.access_log_group_name
  policy_document = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "delivery.logs.amazonaws.com" }
      Action    = ["logs:CreateLogStream", "logs:PutLogEvents"]
      Resource  = "${aws_cloudwatch_log_group.access.arn}:log-stream:*"
      Condition = { StringEquals = { "aws:SourceAccount" = data.aws_caller_identity.current.account_id } }
    }]
  })
}

# CloudFront's delivery API is in us-east-1 only.
resource "aws_cloudwatch_log_delivery_source" "access" {
  provider     = aws.us_east_1
  name         = "bond-screener-web-access"
  log_type     = "ACCESS_LOGS"
  resource_arn = aws_cloudfront_distribution.site.arn
}

resource "aws_cloudwatch_log_delivery_destination" "access" {
  provider      = aws.us_east_1
  name          = "bond-screener-web-access"
  output_format = "json"

  delivery_destination_configuration {
    destination_resource_arn = aws_cloudwatch_log_group.access.arn
  }
}

resource "aws_cloudwatch_log_delivery" "access" {
  provider                 = aws.us_east_1
  delivery_source_name     = aws_cloudwatch_log_delivery_source.access.name
  delivery_destination_arn = aws_cloudwatch_log_delivery_destination.access.arn
  record_fields            = local.access_log_fields

  depends_on = [aws_cloudwatch_log_resource_policy.access]
}
