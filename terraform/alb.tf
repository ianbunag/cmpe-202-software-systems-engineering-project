resource "aws_security_group" "prod_alb" {
  count       = local.enable_production ? 1 : 0
  name        = "${local.slug}-prod-alb-sg"
  description = "Controls inbound web traffic to the production Application Load Balancer"
  vpc_id      = aws_vpc.prod.id

  ingress {
    description = "Allow inbound HTTP from internet"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "Allow inbound HTTPS from internet"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description = "Allow all outbound traffic to Fargate targets and external services"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name        = "${local.slug}-prod-alb-sg"
    Environment = "production"
  }
}

resource "aws_security_group" "prod_fargate" {
  count       = local.enable_production ? 1 : 0
  name        = "${local.slug}-prod-fargate-sg"
  description = "Allows inbound backend API traffic strictly from the production ALB"
  vpc_id      = aws_vpc.prod.id

  ingress {
    description     = "Allow backend port 3001 strictly from production ALB"
    from_port       = 3001
    to_port         = 3001
    protocol        = "tcp"
    security_groups = [aws_security_group.prod_alb[0].id]
  }

  egress {
    description = "Allow all outbound traffic for GHCR image pulls, Secrets Manager, and RDS"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name        = "${local.slug}-prod-fargate-sg"
    Environment = "production"
  }
}

resource "aws_lb" "prod" {
  count              = local.enable_production ? 1 : 0
  name               = "${local.slug}-prod-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.prod_alb[0].id]
  subnets            = [aws_subnet.prod_a.id, aws_subnet.prod_b.id]

  enable_deletion_protection = false

  tags = {
    Name        = "${local.slug}-prod-alb"
    Environment = "production"
  }
}

resource "aws_lb_target_group" "prod_backend" {
  count       = local.enable_production ? 1 : 0
  name        = "${local.slug}-prod-backend-tg"
  port        = 3001
  protocol    = "HTTP"
  vpc_id      = aws_vpc.prod.id
  target_type = "ip"

  health_check {
    enabled             = true
    path                = "/version"
    port                = "3001"
    protocol            = "HTTP"
    matcher             = "200"
    interval            = 30
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }

  deregistration_delay = 30

  tags = {
    Name        = "${local.slug}-prod-backend-tg"
    Environment = "production"
  }
}

resource "aws_acm_certificate" "prod_backend" {
  count             = local.enable_production ? 1 : 0
  domain_name       = local.prod_backend_domain
  validation_method = "DNS"

  tags = {
    Name        = "${local.slug}-prod-backend-cert"
    Environment = "production"
  }

  lifecycle {
    create_before_destroy = true
  }
}

resource "cloudflare_dns_record" "prod_backend_acm_validation" {
  for_each = local.enable_production ? {
    for dvo in aws_acm_certificate.prod_backend[0].domain_validation_options : dvo.domain_name => {
      name   = dvo.resource_record_name
      record = dvo.resource_record_value
      type   = dvo.resource_record_type
    }
  } : {}

  zone_id = var.cloudflare_zone_id
  name    = trimsuffix(each.value.name, ".")
  type    = each.value.type
  content = trimsuffix(each.value.record, ".")
  ttl     = 60
  proxied = false
  comment = local.git_repository
}

resource "aws_acm_certificate_validation" "prod_backend" {
  count                   = local.enable_production ? 1 : 0
  certificate_arn         = aws_acm_certificate.prod_backend[0].arn
  validation_record_fqdns = [for record in cloudflare_dns_record.prod_backend_acm_validation : record.name]
}

resource "aws_lb_listener" "prod_http" {
  count             = local.enable_production ? 1 : 0
  load_balancer_arn = aws_lb.prod[0].arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type = "redirect"

    redirect {
      port        = "443"
      protocol    = "HTTPS"
      status_code = "HTTP_301"
    }
  }
}

resource "aws_lb_listener" "prod_https" {
  count             = local.enable_production ? 1 : 0
  load_balancer_arn = aws_lb.prod[0].arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = aws_acm_certificate_validation.prod_backend[0].certificate_arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.prod_backend[0].arn
  }
}

resource "cloudflare_dns_record" "prod_backend" {
  count   = local.enable_production ? 1 : 0
  zone_id = var.cloudflare_zone_id
  name    = local.prod_backend_domain
  type    = "CNAME"
  content = aws_lb.prod[0].dns_name
  ttl     = 1
  proxied = false
  comment = local.git_repository
}
