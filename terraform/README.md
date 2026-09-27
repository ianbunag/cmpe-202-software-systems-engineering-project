# Terraform Infrastructure

## Purpose
Manage cloud infrastructure and IAM access using a dedicated terraform user secured with a password and mandatory 2FA. This avoids using root access keys while laying the foundation for future standard deployment users and CI/CD OIDC integration.

---

## Prerequisites
- **AWS CLI v2** (`>= 2.32.0`): [Install guide](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html).
- **Terraform CLI** (`~> 1.16.0`).

---

## Setup terraform user

1. **Sign in** to AWS Console as root (with MFA).
2. **Create IAM User**:
   - Check **Provide user access to the AWS Management Console** > select **I want to create an IAM user**.
   - Select **Custom password**, enter a password, and uncheck *"Users must create a new password at next sign-in"*.
   - Attach policies directly: `AdministratorAccess` and `SignInLocalDevelopmentAccess`.
3. **Enable 2FA**:
   - Go to terraform user > **Security credentials** > **Assign MFA device**.

---

## Authenticate & Run Terraform

```bash
# 1. Sign in via browser (prompts for password + 2FA)
aws login --profile terraform

# 2. Set profile & execute
export AWS_PROFILE=terraform
terraform init
terraform apply
```

---

## End Session

```bash
aws logout --profile terraform
unset AWS_PROFILE
```
