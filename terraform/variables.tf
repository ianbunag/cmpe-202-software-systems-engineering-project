variable "root_domain" {
  type        = string
  description = "Root domain name"
}

variable "cloudflare_zone_id" {
  type        = string
  description = "Cloudflare zone ID"
}

variable "github_token" {
  type        = string
  description = "GitHub Personal Access Token with Actions, Secrets, and Administration permissions"
  sensitive   = true
  default     = null
}
