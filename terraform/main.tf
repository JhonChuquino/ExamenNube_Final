terraform {
  required_version = ">= 1.6.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

data "aws_vpc" "default" {
  default = true
}

data "aws_subnets" "default" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default.id]
  }
}

data "aws_ami" "al2" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["amzn2-ami-hvm-*-x86_64-gp2"]
  }
}

resource "aws_security_group" "svc" {
  name_prefix = "supermercado-sg-"
  description = "Abrir puertos 8001 y 8002"
  vpc_id      = data.aws_vpc.default.id

  ingress {
    from_port   = 8001
    to_port     = 8001
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    from_port   = 8002
    to_port     = 8002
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

resource "aws_instance" "svc" {
  ami                         = data.aws_ami.al2.id
  instance_type               = var.instance_type
  vpc_security_group_ids      = [aws_security_group.svc.id]
  associate_public_ip_address = true

  user_data = <<-EOF
    #!/bin/bash
    yum update -y
    yum install -y python3
    pip3 install flask

    mkdir -p /opt
    cat <<'PY' > /opt/app.py
${file("app.py")}
PY

    cat >/etc/systemd/system/misservicios.service <<'UNIT'
[Unit]
Description=Supermercado Servicios
After=network.target

[Service]
ExecStart=/usr/bin/python3 /opt/app.py
Restart=always
User=root
WorkingDirectory=/opt

[Install]
WantedBy=multi-user.target
UNIT

    systemctl daemon-reload
    systemctl enable misservicios
    systemctl start misservicios
  EOF

  tags = {
    Name = "ms-clima-temblor"
  }
}

