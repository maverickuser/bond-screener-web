# CloudFront publishes its metrics in us-east-1, so the alarm and its topic live there (LLD 8, 9.4).
# The topic uses no customer-managed key: CloudWatch cannot publish to a topic encrypted with the
# AWS-managed SNS key, and the messages carry only alarm state.
resource "aws_sns_topic" "alarms" {
  provider = aws.us_east_1
  name     = "bond-screener-web-alarms"
}

# Only when var.alert_email is set. It stays unset for the pilot (accepted risk, tech debt).
resource "aws_sns_topic_subscription" "alarm_email" {
  provider  = aws.us_east_1
  count     = var.alert_email == null ? 0 : 1
  topic_arn = aws_sns_topic.alarms.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

# The webapp's only alarm: edge 5xx from either origin above 1% for five minutes in a row.
resource "aws_cloudwatch_metric_alarm" "cloudfront_5xx" {
  provider            = aws.us_east_1
  alarm_name          = "bond-screener-web-cloudfront-5xx"
  alarm_description   = "CloudFront 5xxErrorRate above 1% for 5 of 5 minutes. Runbook: bond-screener-web LLD section 9.4."
  namespace           = "AWS/CloudFront"
  metric_name         = "5xxErrorRate"
  statistic           = "Average"
  period              = 60
  evaluation_periods  = 5
  datapoints_to_alarm = 5
  threshold           = 1
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alarms.arn]
  ok_actions          = [aws_sns_topic.alarms.arn]

  dimensions = {
    DistributionId = aws_cloudfront_distribution.site.id
    Region         = "Global"
  }
}
