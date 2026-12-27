#!/bin/bash
set -e

echo "Checking infrastructure health..."

# PostgreSQL
echo -n "  postgres... "
docker exec chatbot_postgres pg_isready -U postgres -d saas_chatbot > /dev/null 2>&1 && echo "OK" || echo "FAIL"

# pgvector extension
echo -n "  pgvector extension... "
docker exec chatbot_postgres psql -U postgres -d saas_chatbot -c "SELECT extname FROM pg_extension WHERE extname = 'vector';" | grep -q vector && echo "OK" || echo "FAIL"

# Redis
echo -n "  redis... "
docker exec chatbot_redis redis-cli -a "${REDIS_PASSWORD:-redispass}" ping 2>/dev/null | grep -q PONG && echo "OK" || echo "FAIL"

# Kafka
echo -n "  kafka... "
docker exec chatbot_kafka kafka-topics --bootstrap-server localhost:9092 --list > /dev/null 2>&1 && echo "OK" || echo "FAIL"

echo ""
echo "Kafka UI: http://localhost:8080"
echo "All checks complete."
