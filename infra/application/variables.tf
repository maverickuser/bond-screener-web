variable "aws_region" {
  description = "Region of the site bucket and the Terraform state."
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
