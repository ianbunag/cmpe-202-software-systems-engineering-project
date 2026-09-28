resource "aws_security_group" "rds_sg" {
  name        = "cmpe202-rds-sg"
  description = "Allow inbound MySQL traffic from workstations"

  ingress {
    from_port   = 3306
    to_port     = 3306
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_db_instance" "mysql" {
  identifier                  = "cmpe202-mysql"
  engine                      = "mysql"
  engine_version              = "8.4.9"
  instance_class              = "db.t4g.micro"
  allocated_storage           = 20
  max_allocated_storage       = 20
  storage_type                = "gp2"
  storage_encrypted           = true
  auto_minor_version_upgrade  = true
  backup_retention_period     = 1
  copy_tags_to_snapshot       = true
  deletion_protection         = false
  db_name                     = "cmpe202"
  username                    = "admin"
  manage_master_user_password = true
  publicly_accessible         = true
  vpc_security_group_ids      = [aws_security_group.rds_sg.id]
  multi_az                    = false
  skip_final_snapshot         = true
}

resource "cloudflare_dns_record" "db" {
  zone_id = var.cloudflare_zone_id
  name    = local.db_domain
  type    = "CNAME"
  content = aws_db_instance.mysql.address
  ttl     = 1
  comment = local.git_repository
}

resource "aws_secretsmanager_secret_rotation" "db" {
  secret_id        = local.db_secret_arn
  rotation_enabled = false
}
