resource "aws_security_group" "alb" {
  name        = "${local.slug}-prod-alb-sg"
  description = "Controls inbound web traffic to the Application Load Balancer"
  vpc_id      = aws_vpc.main.id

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
    description = "Allow all outbound traffic to targets and external services"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name        = "${local.slug}-alb-sg"
    Environment = "shared"
  }
}

resource "aws_security_group" "prod_fargate" {
  count       = local.enable_production ? 1 : 0
  name        = "${local.slug}-prod-fargate-sg"
  description = "Allows inbound backend API traffic strictly from the ALB"
  vpc_id      = aws_vpc.main.id

  ingress {
    description     = "Allow backend port 3001 strictly from ALB"
    from_port       = 3001
    to_port         = 3001
    protocol        = "tcp"
    security_groups = [aws_security_group.alb.id]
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

resource "aws_lb" "main" {
  name               = "${local.slug}-prod-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets            = [aws_subnet.prod_a.id, aws_subnet.prod_b.id]

  enable_deletion_protection = false
  drop_invalid_header_fields = true

  tags = {
    Name        = "${local.slug}-alb"
    Environment = "shared"
  }
}

resource "aws_lb_target_group" "prod_backend" {
  count       = local.enable_production ? 1 : 0
  name        = "${local.slug}-prod-backend-tg"
  port        = 3001
  protocol    = "HTTP"
  vpc_id      = aws_vpc.main.id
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

resource "aws_lb_target_group" "staging_frontend" {
  name        = "${local.slug}-staging-fe-tg"
  port        = 3000
  protocol    = "HTTP"
  vpc_id      = aws_vpc.main.id
  target_type = "instance"

  health_check {
    enabled             = true
    path                = "/"
    port                = "3000"
    protocol            = "HTTP"
    matcher             = "200"
    interval            = 30
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }

  deregistration_delay = 30

  tags = {
    Name        = "${local.slug}-staging-fe-tg"
    Environment = "staging"
  }
}

resource "aws_lb_target_group_attachment" "staging_frontend" {
  target_group_arn = aws_lb_target_group.staging_frontend.arn
  target_id        = aws_instance.staging.id
  port             = 3000
}

resource "aws_lb_target_group" "staging_backend" {
  name        = "${local.slug}-staging-be-tg"
  port        = 3001
  protocol    = "HTTP"
  vpc_id      = aws_vpc.main.id
  target_type = "instance"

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
    Name        = "${local.slug}-staging-be-tg"
    Environment = "staging"
  }
}

resource "aws_lb_target_group_attachment" "staging_backend" {
  target_group_arn = aws_lb_target_group.staging_backend.arn
  target_id        = aws_instance.staging.id
  port             = 3001
}

resource "aws_acm_certificate" "staging_frontend_alb" {
  domain_name       = local.staging_domain
  validation_method = "DNS"

  tags = {
    Name        = "${local.slug}-staging-fe-cert"
    Environment = "staging"
  }

  lifecycle {
    create_before_destroy = true
  }
}

resource "cloudflare_dns_record" "staging_frontend_alb_acm_validation" {
  for_each = {
    for dvo in aws_acm_certificate.staging_frontend_alb.domain_validation_options : dvo.domain_name => {
      name   = dvo.resource_record_name
      record = dvo.resource_record_value
      type   = dvo.resource_record_type
    }
  }

  zone_id = var.cloudflare_zone_id
  name    = trimsuffix(each.value.name, ".")
  type    = each.value.type
  content = trimsuffix(each.value.record, ".")
  ttl     = 60
  proxied = false
  comment = local.git_repository
}

resource "aws_acm_certificate_validation" "staging_frontend_alb" {
  certificate_arn         = aws_acm_certificate.staging_frontend_alb.arn
  validation_record_fqdns = [for record in cloudflare_dns_record.staging_frontend_alb_acm_validation : record.name]
}

resource "aws_acm_certificate" "staging_backend_alb" {
  domain_name       = local.staging_backend_domain
  validation_method = "DNS"

  tags = {
    Name        = "${local.slug}-staging-be-cert"
    Environment = "staging"
  }

  lifecycle {
    create_before_destroy = true
  }
}

resource "cloudflare_dns_record" "staging_backend_alb_acm_validation" {
  for_each = {
    for dvo in aws_acm_certificate.staging_backend_alb.domain_validation_options : dvo.domain_name => {
      name   = dvo.resource_record_name
      record = dvo.resource_record_value
      type   = dvo.resource_record_type
    }
  }

  zone_id = var.cloudflare_zone_id
  name    = trimsuffix(each.value.name, ".")
  type    = each.value.type
  content = trimsuffix(each.value.record, ".")
  ttl     = 60
  proxied = false
  comment = local.git_repository
}

resource "aws_acm_certificate_validation" "staging_backend_alb" {
  certificate_arn         = aws_acm_certificate.staging_backend_alb.arn
  validation_record_fqdns = [for record in cloudflare_dns_record.staging_backend_alb_acm_validation : record.name]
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

resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.main.arn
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

resource "aws_lb_listener" "https" {
  load_balancer_arn = aws_lb.main.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = aws_acm_certificate_validation.staging_frontend_alb.certificate_arn

  default_action {
    type = "fixed-response"

    fixed_response {
      content_type = "text/plain"
      message_body = "Not Found"
      status_code  = "404"
    }
  }
}

resource "aws_lb_listener_certificate" "staging_backend" {
  listener_arn    = aws_lb_listener.https.arn
  certificate_arn = aws_acm_certificate_validation.staging_backend_alb.certificate_arn
}

resource "aws_lb_listener_certificate" "prod_backend" {
  count           = local.enable_production ? 1 : 0
  listener_arn    = aws_lb_listener.https.arn
  certificate_arn = aws_acm_certificate_validation.prod_backend[0].certificate_arn
}

resource "aws_lb_listener_rule" "staging_frontend" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 10

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.staging_frontend.arn
  }

  condition {
    host_header {
      values = [local.staging_domain]
    }
  }
}

resource "aws_lb_listener_rule" "staging_backend" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 20

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.staging_backend.arn
  }

  condition {
    host_header {
      values = [local.staging_backend_domain]
    }
  }
}

resource "aws_lb_listener_rule" "prod_backend" {
  count        = local.enable_production ? 1 : 0
  listener_arn = aws_lb_listener.https.arn
  priority     = 30

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.prod_backend[0].arn
  }

  condition {
    host_header {
      values = [local.prod_backend_domain]
    }
  }
}

resource "cloudflare_dns_record" "prod_backend" {
  count   = local.enable_production ? 1 : 0
  zone_id = var.cloudflare_zone_id
  name    = local.prod_backend_domain
  type    = "CNAME"
  content = aws_lb.main.dns_name
  ttl     = 1
  proxied = false
  comment = local.git_repository
}
