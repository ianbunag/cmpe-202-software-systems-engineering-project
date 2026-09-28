locals {
  team_members = [
    "bryce.takaha@sjsu.edu",
    "alexander.barbieri@sjsu.edu",
    "yinlong.mi@sjsu.edu",
    "johnian.bunag@sjsu.edu",
  ]
}

resource "aws_iam_user" "members" {
  for_each      = toset(local.team_members)
  name          = each.value
  force_destroy = true
}

resource "aws_iam_user_login_profile" "members" {
  for_each                = aws_iam_user.members
  user                    = each.value.name
  password_reset_required = true

  lifecycle {
    ignore_changes = [password_reset_required]
  }
}

resource "aws_iam_group" "developers" {
  name = "developers"
}

resource "aws_iam_group_membership" "developers" {
  name  = "developers-membership"
  users = [for u in aws_iam_user.members : u.name]
  group = aws_iam_group.developers.name
}

data "aws_iam_policy_document" "self_manage_mfa" {
  statement {
    sid    = "AllowViewAccountAndConsole"
    effect = "Allow"
    actions = [
      "iam:GetAccountPasswordPolicy",
      "iam:GetAccountSummary",
      "iam:ListAccountAliases",
      "iam:ListUsers",
      "iam:ListVirtualMFADevices",
      "iam:ListMFADevices",
      "uxc:*",
      "account:Get*"
    ]
    resources = ["*"]
  }

  statement {
    sid    = "AllowManageOwnCredentialsAndMFA"
    effect = "Allow"
    actions = [
      "iam:ChangePassword",
      "iam:GetUser",
      "iam:GetLoginProfile",
      "iam:ListAccessKeys",
      "iam:ListSigningCertificates",
      "iam:ListSSHPublicKeys",
      "iam:ListServiceSpecificCredentials",
      "iam:GetMFADevice",
      "iam:CreateVirtualMFADevice",
      "iam:DeleteVirtualMFADevice",
      "iam:EnableMFADevice",
      "iam:ResyncMFADevice",
      "iam:DeactivateMFADevice"
    ]
    resources = [
      "arn:aws:iam::*:user/$${aws:username}",
      "arn:aws:iam::*:mfa/*"
    ]
  }
}

resource "aws_iam_policy" "self_manage_mfa" {
  name        = "developer-self-manage-mfa"
  description = "Allows developers to manage their own password, MFA, and view basic account info"
  policy      = data.aws_iam_policy_document.self_manage_mfa.json
}

resource "aws_iam_group_policy_attachment" "developers_self_manage_mfa" {
  group      = aws_iam_group.developers.name
  policy_arn = aws_iam_policy.self_manage_mfa.arn
}

resource "aws_iam_group_policy_attachment" "developers_rds_readonly" {
  group      = aws_iam_group.developers.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonRDSReadOnlyAccess"
}

data "aws_iam_policy_document" "secrets_readonly" {
  statement {
    sid    = "AllowReadDatabaseCredentials"
    effect = "Allow"
    actions = [
      "secretsmanager:GetSecretValue",
      "secretsmanager:DescribeSecret"
    ]
    resources = [local.db_secret_arn]
  }

  statement {
    sid    = "AllowListSecrets"
    effect = "Allow"
    actions = [
      "secretsmanager:ListSecrets"
    ]
    resources = ["*"]
  }
}

resource "aws_iam_policy" "secrets_readonly" {
  name        = "developers-secrets-readonly"
  description = "Allows developers to view database credentials in Secrets Manager without modifying them"
  policy      = data.aws_iam_policy_document.secrets_readonly.json
}

resource "aws_iam_group_policy_attachment" "developers_secrets_readonly" {
  group      = aws_iam_group.developers.name
  policy_arn = aws_iam_policy.secrets_readonly.arn
}

output "initial_passwords" {
  description = "Initial generated temporary passwords for team members"
  value       = { for u, p in aws_iam_user_login_profile.members : u => p.password }
  sensitive   = true
}
