resource "aws_cloudwatch_log_group" "prod_backend" {
  count             = local.enable_production ? 1 : 0
  name              = "/ecs/${local.slug}-prod-backend"
  retention_in_days = 7

  tags = {
    Name        = "${local.slug}-prod-backend-logs"
    Environment = "production"
  }
}

resource "aws_ecs_cluster" "prod" {
  count = local.enable_production ? 1 : 0
  name  = "${local.slug}-production"

  tags = {
    Name        = "${local.slug}-prod-ecs-cluster"
    Environment = "production"
  }
}

data "aws_iam_policy_document" "ecs_tasks_assume_role" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "prod_ecs_task_execution" {
  count              = local.enable_production ? 1 : 0
  name               = "${local.slug}-prod-ecs-task-execution-role"
  assume_role_policy = data.aws_iam_policy_document.ecs_tasks_assume_role.json

  tags = {
    Name        = "${local.slug}-prod-ecs-task-execution-role"
    Environment = "production"
  }
}

resource "aws_iam_role_policy_attachment" "prod_ecs_task_execution_standard" {
  count      = local.enable_production ? 1 : 0
  role       = aws_iam_role.prod_ecs_task_execution[0].name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

data "aws_iam_policy_document" "prod_ecs_task_execution_secrets" {
  statement {
    sid    = "AllowReadProductionSecrets"
    effect = "Allow"
    actions = [
      "secretsmanager:GetSecretValue",
      "secretsmanager:DescribeSecret"
    ]
    resources = [
      aws_secretsmanager_secret.production_env.arn
    ]
  }
}

resource "aws_iam_role_policy" "prod_ecs_task_execution_secrets" {
  count       = local.enable_production ? 1 : 0
  name_prefix = "${local.slug}-prod-ecs-secrets-"
  role        = aws_iam_role.prod_ecs_task_execution[0].id
  policy      = data.aws_iam_policy_document.prod_ecs_task_execution_secrets.json
}

resource "aws_iam_role" "prod_ecs_task" {
  count              = local.enable_production ? 1 : 0
  name               = "${local.slug}-prod-ecs-task-role"
  assume_role_policy = data.aws_iam_policy_document.ecs_tasks_assume_role.json

  tags = {
    Name        = "${local.slug}-prod-ecs-task-role"
    Environment = "production"
  }
}

resource "aws_ecs_task_definition" "prod_backend" {
  count                    = local.enable_production ? 1 : 0
  family                   = "${local.slug}-prod-backend"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = "256"
  memory                   = "512"
  execution_role_arn       = aws_iam_role.prod_ecs_task_execution[0].arn
  task_role_arn            = aws_iam_role.prod_ecs_task[0].arn

  container_definitions = jsonencode([
    {
      name      = "backend"
      image     = local.backend_image
      essential = true

      portMappings = [
        {
          containerPort = 3001
          hostPort      = 3001
          protocol      = "tcp"
        }
      ]

      secrets = [
        for key in keys(local.prod_secrets_map) : {
          name      = key
          valueFrom = "${aws_secretsmanager_secret.production_env.arn}:${key}::"
        }
      ]

      logConfiguration = {
        logDriver = "awslogs"
        options = {
          "awslogs-group"         = aws_cloudwatch_log_group.prod_backend[0].name
          "awslogs-region"        = data.aws_region.current.region
          "awslogs-stream-prefix" = "backend"
        }
      }
    }
  ])

  tags = {
    Name        = "${local.slug}-prod-backend-task"
    Environment = "production"
  }
}

resource "aws_ecs_service" "prod_backend" {
  count           = local.enable_production ? 1 : 0
  name            = "${local.slug}-prod-backend-service"
  cluster         = aws_ecs_cluster.prod[0].id
  task_definition = aws_ecs_task_definition.prod_backend[0].arn
  desired_count   = 2
  launch_type     = "FARGATE"

  deployment_minimum_healthy_percent = 50
  deployment_maximum_percent         = 200

  network_configuration {
    subnets          = [aws_subnet.prod_a.id, aws_subnet.prod_b.id]
    security_groups  = [aws_security_group.prod_fargate[0].id]
    assign_public_ip = true
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.prod_backend[0].arn
    container_name   = "backend"
    container_port   = 3001
  }

  depends_on = [
    aws_lb_listener.https,
    aws_lb_listener_rule.prod_backend
  ]

  tags = {
    Name        = "${local.slug}-prod-backend-service"
    Environment = "production"
  }
}

resource "aws_appautoscaling_target" "prod_backend" {
  count              = local.enable_production ? 1 : 0
  max_capacity       = 4
  min_capacity       = 2
  resource_id        = "service/${aws_ecs_cluster.prod[0].name}/${aws_ecs_service.prod_backend[0].name}"
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace  = "ecs"
}

resource "aws_appautoscaling_policy" "prod_backend_cpu" {
  count              = local.enable_production ? 1 : 0
  name               = "${local.slug}-prod-backend-cpu-scaling"
  policy_type        = "TargetTrackingScaling"
  resource_id        = aws_appautoscaling_target.prod_backend[0].resource_id
  scalable_dimension = aws_appautoscaling_target.prod_backend[0].scalable_dimension
  service_namespace  = aws_appautoscaling_target.prod_backend[0].service_namespace

  target_tracking_scaling_policy_configuration {
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }

    target_value       = 70.0
    scale_in_cooldown  = 300
    scale_out_cooldown = 60
  }
}
