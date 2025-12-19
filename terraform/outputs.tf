output "clima_url_base" {
  value = "http://${aws_instance.svc.public_dns}:8001/supermercado"
}
