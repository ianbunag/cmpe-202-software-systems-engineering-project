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
  name_prefix = "developer-self-manage-mfa-"
  description = "Allows developers to manage their own password, MFA, and view basic account info"
  policy      = data.aws_iam_policy_document.self_manage_mfa.json

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_iam_group_policy_attachment" "developers_self_manage_mfa" {
  group      = aws_iam_group.developers.name
  policy_arn = aws_iam_policy.self_manage_mfa.arn

  lifecycle {
    create_before_destroy = true
  }
}

data "aws_iam_policy_document" "enforce_mfa" {
  statement {
    sid    = "DenyAllExceptMFASetupWithoutMFA"
    effect = "Deny"
    not_actions = [
      "iam:CreateVirtualMFADevice",
      "iam:EnableMFADevice",
      "iam:GetUser",
      "iam:ListMFADevices",
      "iam:ListVirtualMFADevices",
      "iam:ResyncMFADevice",
      "iam:ChangePassword"
    ]
    resources = ["*"]
    condition {
      test     = "BoolIfExists"
      variable = "aws:MultiFactorAuthPresent"
      values   = ["false"]
    }
  }
}

resource "aws_iam_policy" "enforce_mfa" {
  name_prefix = "developers-enforce-mfa-"
  description = "Denies all actions except MFA setup until MFA is active"
  policy      = data.aws_iam_policy_document.enforce_mfa.json

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_iam_group_policy_attachment" "developers_enforce_mfa" {
  group      = aws_iam_group.developers.name
  policy_arn = aws_iam_policy.enforce_mfa.arn

  lifecycle {
    create_before_destroy = true
  }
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
    resources = [
      local.db_secret_arn,
      aws_secretsmanager_secret.staging_env.arn
    ]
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
  name_prefix = "developers-secrets-readonly-"
  description = "Allows developers to view credentials in Secrets Manager without modifying them"
  policy      = data.aws_iam_policy_document.secrets_readonly.json

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_iam_group_policy_attachment" "developers_secrets_readonly" {
  group      = aws_iam_group.developers.name
  policy_arn = aws_iam_policy.secrets_readonly.arn

  lifecycle {
    create_before_destroy = true
  }
}

data "aws_iam_policy_document" "developer_staging_ec2_access" {
  statement {
    sid    = "AllowConsoleDiscovery"
    effect = "Allow"
    actions = [
      "ec2:DescribeInstances",
      "ec2:DescribeInstanceStatus",
      "ec2:DescribeTags",
      "ec2:DescribeInstanceTypes",
      "ec2:DescribeSecurityGroups",
      "ec2:DescribeSecurityGroupRules",
      "ec2:DescribeRouteTables",
      "ec2:DescribeImages",
      "ec2:DescribeAddresses",
      "ec2:DescribeSubnets",
      "ec2:DescribeVpcs",
      "ec2:DescribeNetworkInterfaces",
      "ec2:DescribeAvailabilityZones",
      "cloudfront:ListDistributions",
      "cloudfront:ListInvalidations",
      "acm:ListCertificates"
    ]
    resources = ["*"]
  }

  statement {
    sid    = "AllowCloudFrontReadOnly"
    effect = "Allow"
    actions = [
      "cloudfront:GetDistribution",
      "cloudfront:GetDistributionConfig",
      "cloudfront:GetInvalidation"
    ]
    resources = [
      aws_cloudfront_distribution.staging_frontend.arn,
      aws_cloudfront_distribution.staging_backend.arn
    ]
  }

  statement {
    sid    = "AllowACMReadOnly"
    effect = "Allow"
    actions = [
      "acm:DescribeCertificate",
      "acm:GetCertificate"
    ]
    resources = [
      aws_acm_certificate.staging_frontend.arn,
      aws_acm_certificate.staging_backend.arn
    ]
  }

  statement {
    sid    = "AllowStartStopStagingEC2"
    effect = "Allow"
    actions = [
      "ec2:StartInstances",
      "ec2:StopInstances"
    ]
    resources = [aws_instance.staging.arn]
  }

  statement {
    sid    = "AllowEC2InstanceConnect"
    effect = "Allow"
    actions = [
      "ec2-instance-connect:SendSSHPublicKey"
    ]
    resources = [aws_instance.staging.arn]
    condition {
      test     = "StringEquals"
      variable = "ec2:osuser"
      values   = ["ubuntu"]
    }
  }

  statement {
    sid    = "DenyTerminateStagingEC2"
    effect = "Deny"
    actions = [
      "ec2:TerminateInstances"
    ]
    resources = [aws_instance.staging.arn]
  }
}

resource "aws_iam_policy" "developer_staging_ec2_access" {
  name_prefix = "developers-staging-ec2-access-"
  description = "Allows developers to view, start/stop, and connect via EC2 Instance Connect to the staging EC2 instance, and denies termination"
  policy      = data.aws_iam_policy_document.developer_staging_ec2_access.json

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_iam_group_policy_attachment" "developers_staging_ec2_access" {
  group      = aws_iam_group.developers.name
  policy_arn = aws_iam_policy.developer_staging_ec2_access.arn

  lifecycle {
    create_before_destroy = true
  }
}

data "aws_iam_policy_document" "staging_ec2_assume_role" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "staging_ec2" {
  name               = "${local.slug}-staging-ec2-role"
  assume_role_policy = data.aws_iam_policy_document.staging_ec2_assume_role.json
}

data "aws_iam_policy_document" "staging_ec2_secrets" {
  statement {
    sid    = "AllowReadStagingSecrets"
    effect = "Allow"
    actions = [
      "secretsmanager:GetSecretValue",
      "secretsmanager:DescribeSecret"
    ]
    resources = [
      aws_secretsmanager_secret.staging_env.arn,
      aws_secretsmanager_secret.staging_deployer_key.arn
    ]
  }
}

resource "aws_iam_role_policy" "staging_ec2_secrets" {
  name_prefix = "${local.slug}-staging-ec2-secrets-"
  role        = aws_iam_role.staging_ec2.id
  policy      = data.aws_iam_policy_document.staging_ec2_secrets.json

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_iam_instance_profile" "staging_ec2" {
  name = "${local.slug}-staging-ec2-instance-profile"
  role = aws_iam_role.staging_ec2.name
}

output "initial_passwords" {
  description = "Initial generated temporary passwords for team members"
  value       = { for u, p in aws_iam_user_login_profile.members : u => p.password }
  sensitive   = true
}
