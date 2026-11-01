#!/bin/bash
set -euo pipefail

export HOME="${HOME:-/root}"
export PATH="$HOME/.local/bin:$PATH"
export ANSIBLE_LOG_PATH="/tmp/ansible.log"
export GIT_SSH_COMMAND="ssh -i /home/ubuntu/.ssh/id_ed25519 -o StrictHostKeyChecking=accept-new"

ansible-pull -U "git@github.com:ianbunag/cmpe-202-software-systems-engineering-project.git" ansible-docker-user.yml
