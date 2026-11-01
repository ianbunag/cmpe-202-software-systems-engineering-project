#!/bin/bash
set -euo pipefail

# Redirect stdout & stderr to /var/log/user-data.log and the EC2 System Log serial console (/dev/console)
exec > >(tee -a /var/log/user-data.log | logger -t user-data -s 2>/dev/console) 2>&1

# 1. Environment and PATH setup
export HOME="$${HOME:-/root}"
export PATH="$HOME/.local/bin:$PATH"

# 2. Bootstrap pipx, Ansible, and AWS CLI via apt
if ! command -v ansible >/dev/null 2>&1; then
    apt-get update
    apt-get install -y pipx unzip curl git awscli
    pipx ensurepath
    pipx install --include-deps ansible
fi

# 3. Ensure AWS CLI is present
if ! command -v aws >/dev/null 2>&1; then
    apt-get update
    apt-get install -y awscli
fi

# 4. Inject deployer keys into ubuntu user
install -d -m 700 -o ubuntu -g ubuntu /home/ubuntu/.ssh
echo "${CI_RUNNER_PUBLIC_KEY}" >> /home/ubuntu/.ssh/authorized_keys

# Retrieve GitHub deploy private key securely from AWS Secrets Manager
for i in {1..5}; do
    if aws secretsmanager get-secret-value \
        --secret-id "${DEPLOYER_KEY_SECRET_NAME}" \
        --region "${AWS_REGION}" \
        --query SecretString \
        --output text > /home/ubuntu/.ssh/id_ed25519; then
        break
    fi
    sleep 2
done

chmod 600 /home/ubuntu/.ssh/authorized_keys /home/ubuntu/.ssh/id_ed25519
ssh-keyscan -t rsa,ecdsa,ed25519 github.com >> /home/ubuntu/.ssh/known_hosts 2>/dev/null || true
chmod 644 /home/ubuntu/.ssh/known_hosts || true
chown -R ubuntu:ubuntu /home/ubuntu/.ssh

# 5. Configure root to reuse ubuntu user's SSH keys
cp -r /home/ubuntu/.ssh /root/.ssh
chown -R root:root /root/.ssh
export GIT_SSH_COMMAND="ssh -i /root/.ssh/id_ed25519 -o UserKnownHostsFile=/root/.ssh/known_hosts"

# 6. Configure Ansible log in /tmp accessible to all users
touch /tmp/ansible.log
chmod 666 /tmp/ansible.log
export ANSIBLE_LOG_PATH=/tmp/ansible.log

# 7. Execute system bootstrap playbook via ansible-pull
ansible-pull -U "${GIT_REPOSITORY}" ansible-playbook.yml || true

# 8. Execute application deploy playbook via ansible-pull
ansible-pull -U "${GIT_REPOSITORY}" ansible-docker-user.yml || true
