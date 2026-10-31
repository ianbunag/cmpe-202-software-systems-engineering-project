#!/bin/bash
set -euo pipefail

# 1. Environment and PATH setup
export HOME="$${HOME:-/root}"
export PATH="$HOME/.local/bin:$PATH"

# 2. Bootstrap pipx and Ansible
if ! command -v ansible >/dev/null 2>&1; then
    apt-get update
    apt-get install -y pipx unzip curl git
    pipx ensurepath
    pipx install --include-deps ansible
fi

# 3. Install AWS CLI v2 if not present
if ! command -v aws >/dev/null 2>&1; then
    curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "/tmp/awscliv2.zip"
    unzip -q /tmp/awscliv2.zip -d /tmp
    /tmp/aws/install
    rm -rf /tmp/aws /tmp/awscliv2.zip
fi

# 4. Inject deployer public key into ubuntu user authorized_keys
install -d -m 700 -o ubuntu -g ubuntu /home/ubuntu/.ssh
echo "${DEPLOYER_PUBLIC_KEY}" >> /home/ubuntu/.ssh/authorized_keys
chmod 600 /home/ubuntu/.ssh/authorized_keys
chown ubuntu:ubuntu /home/ubuntu/.ssh/authorized_keys

# 5. Pre-populate GitHub host keys
ssh-keyscan -t rsa,ecdsa,ed25519 github.com >> /home/ubuntu/.ssh/known_hosts 2>/dev/null || true
chmod 644 /home/ubuntu/.ssh/known_hosts
chown ubuntu:ubuntu /home/ubuntu/.ssh/known_hosts

# 6. Clone repository into /opt/bayjbnb-staging
if [ ! -d "/opt/bayjbnb-staging/.git" ]; then
    mkdir -p /opt/bayjbnb-staging
    git clone "${GIT_REPOSITORY}" /opt/bayjbnb-staging
    chown -R ubuntu:ubuntu /opt/bayjbnb-staging
fi

# 7. Execute initial system bootstrap playbook if present
cd /opt/bayjbnb-staging
if [ -f "ansible-playbook.yml" ]; then
    ansible-playbook -i localhost, -c local ansible-playbook.yml || true
fi

# 8. Execute initial container deploy playbook if present
if [ -f "ansible-docker-user.yml" ]; then
    ansible-playbook -i localhost, -c local ansible-docker-user.yml || true
fi
