#!/bin/bash
set -euo pipefail

# Redirect stdout & stderr to /var/log/user-data.log and the EC2 System Log serial console (/dev/console)
exec > >(tee -a /var/log/user-data.log | logger -t user-data -s 2>/dev/console) 2>&1

# 1. Environment and PATH setup
export HOME="$${HOME:-/root}"
export PATH="$HOME/.local/bin:$PATH"

# 2. Bootstrap pipx, Ansible, and AWS CLI globally for all users
if ! command -v ansible-pull >/dev/null 2>&1; then
    apt-get update
    apt-get install -y pipx unzip curl git awscli
    PIPX_HOME=/opt/pipx PIPX_BIN_DIR=/usr/local/bin pipx install --include-deps ansible
    chmod -R 755 /opt/pipx
fi

# 3. Ensure AWS CLI is present
if ! command -v aws >/dev/null 2>&1; then
    apt-get update
    apt-get install -y awscli
fi

# 4. Configure GitHub host verification system-wide
mkdir -p /etc/ssh
ssh-keyscan -t rsa,ecdsa,ed25519 github.com >> /etc/ssh/ssh_known_hosts 2>/dev/null || true
chmod 644 /etc/ssh/ssh_known_hosts || true

# 5. Setup SSH directories
install -d -m 700 -o ubuntu -g ubuntu /home/ubuntu/.ssh
install -d -m 700 -o root -g root /root/.ssh

# Inject CI runner public key into ubuntu user
echo "${CI_RUNNER_PUBLIC_KEY}" >> /home/ubuntu/.ssh/authorized_keys
chmod 600 /home/ubuntu/.ssh/authorized_keys
chown ubuntu:ubuntu /home/ubuntu/.ssh/authorized_keys

# Retrieve GitHub deploy private key securely into /root/.ssh/id_ed25519
for i in {1..10}; do
    if aws secretsmanager get-secret-value \
        --secret-id "${DEPLOYER_KEY_SECRET_NAME}" \
        --region "${AWS_REGION}" \
        --query SecretString \
        --output text > /root/.ssh/id_ed25519; then
        break
    fi
    sleep 2
done

chmod 600 /root/.ssh/id_ed25519
chown root:root /root/.ssh/id_ed25519

# Provide ubuntu with its own copy (mode 0600, owned by ubuntu)
cp /root/.ssh/id_ed25519 /home/ubuntu/.ssh/id_ed25519
chmod 600 /home/ubuntu/.ssh/id_ed25519
chown ubuntu:ubuntu /home/ubuntu/.ssh/id_ed25519

# Populate per-user known_hosts from system-wide file
cp /etc/ssh/ssh_known_hosts /root/.ssh/known_hosts
cp /etc/ssh/ssh_known_hosts /home/ubuntu/.ssh/known_hosts
chmod 644 /root/.ssh/known_hosts /home/ubuntu/.ssh/known_hosts
chown root:root /root/.ssh/known_hosts
chown ubuntu:ubuntu /home/ubuntu/.ssh/known_hosts

# 6. Configure Ansible log and SSH in /tmp accessible to all users
touch /tmp/ansible.log
chmod 666 /tmp/ansible.log
export ANSIBLE_LOG_PATH=/tmp/ansible.log
export GIT_SSH_COMMAND="ssh -i /root/.ssh/id_ed25519 -o StrictHostKeyChecking=accept-new -o BatchMode=yes"

# 7. Execute system bootstrap playbook via ansible-pull
ansible-pull -U "${GIT_REPOSITORY}" ansible-playbook.yml || true

# 8. Execute application deploy playbook via ansible-pull
ansible-pull -U "${GIT_REPOSITORY}" ansible-docker-user.yml || true
