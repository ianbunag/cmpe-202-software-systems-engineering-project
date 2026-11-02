terraform {
  required_version = "~> 1.16.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.24"
    }
    google = {
      source  = "hashicorp/google-beta"
      version = ">= 8.7.0"
    }
    tls = {
      source  = "hashicorp/tls"
      version = "~> 4.4.2"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.9.1"
    }
    github = {
      source  = "integrations/github"
      version = "~> 6.13.0"
    }
    http = {
      source  = "hashicorp/http"
      version = "~> 3.6.3"
    }
  }
}
