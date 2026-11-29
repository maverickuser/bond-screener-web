terraform {
  required_version = "~> 1.16.4"

  # State (LLD 8). A backend block cannot read variables, so the region, which is var.aws_region,
  # is passed at init: `terraform init -backend-config=region=<var.aws_region>`.
  backend "s3" {
    bucket       = "bond-screener-web-terraform-state"
    key          = "application/terraform.tfstate"
    use_lockfile = true
  }

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "= 6.61.0"
    }
  }
}

# The site bucket and the state live in var.aws_region.
provider "aws" {
  region = var.aws_region

  default_tags {
    tags = local.tags
  }
}

# CloudFront requires its certificate in us-east-1 and publishes its metrics there.
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"

  default_tags {
    tags = local.tags
  }
}

locals {
  tags = {
    Service = "bond-screener-web"
    Root    = "application"
  }
}
