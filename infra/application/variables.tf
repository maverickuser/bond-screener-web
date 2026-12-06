variable "aws_region" {
  description = "Region of the site bucket and the Terraform state. It must equal data-processing-service's region: the origin-secret SSM parameter is read through the default provider, which uses this region."
  type        = string
  default     = "ap-south-1"

  validation {
    condition     = can(regex("^[a-z]{2}(-[a-z]+)+-[0-9]$", var.aws_region))
    error_message = "aws_region must be an AWS region name such as ap-south-1."
  }
}

variable "hosted_zone_id" {
  description = "ID of the existing public kagent.app hosted zone (HOSTED_ZONE_ID secret). The zone is never managed here."
  type        = string

  validation {
    condition     = can(regex("^Z[A-Z0-9]{1,31}$", var.hosted_zone_id))
    error_message = "hosted_zone_id must be a Route 53 hosted zone ID such as Z0123456789ABC."
  }
}

variable "domain_name" {
  description = "Public name of the site."
  type        = string
  default     = "bonds.kagent.app"

  validation {
    condition     = can(regex("^([a-z0-9-]{1,63}\\.)+[a-z]{2,63}$", var.domain_name)) && length(var.domain_name) <= 253
    error_message = "domain_name must be a lower-case DNS name."
  }
}

variable "api_domain_name" {
  description = "Domain of data-processing-service's API, the origin of /v1/screener/*."
  type        = string
  default     = "processing.kagent.app"

  validation {
    condition     = can(regex("^([a-z0-9-]{1,63}\\.)+[a-z]{2,63}$", var.api_domain_name)) && length(var.api_domain_name) <= 253
    error_message = "api_domain_name must be a lower-case DNS name."
  }
}

variable "screener_origin_secret_parameter" {
  description = "Name of the SSM SecureString parameter data-processing-service writes the screener origin secret to. A name only; the value is read at plan time."
  type        = string
  default     = "/data-processing-service/screener-origin-secret"

  validation {
    condition     = can(regex("^(/[A-Za-z0-9_.-]+)+$", var.screener_origin_secret_parameter)) && length(var.screener_origin_secret_parameter) <= 1011
    error_message = "screener_origin_secret_parameter must be a hierarchical SSM parameter name such as /data-processing-service/screener-origin-secret."
  }
}

variable "alert_email" {
  description = "Recipient of the alarm topic. null (the pilot) creates no subscription."
  type        = string
  default     = null

  validation {
    condition     = var.alert_email == null || can(regex("^[^@[:space:]]{1,64}@([a-z0-9-]{1,63}\\.)+[a-z]{2,63}$", var.alert_email))
    error_message = "alert_email must be null or an email address."
  }
}
