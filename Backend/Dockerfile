# syntax=docker/dockerfile:1
FROM eclipse-temurin:21-jdk-jammy AS build
ARG SERVICE=user-services
WORKDIR /workspace
COPY mvnw .
COPY .mvn .mvn
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw
COPY . .
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -DskipTests -pl ${SERVICE} -am package

FROM eclipse-temurin:21-jre-jammy AS runtime
ARG SERVICE=user-services
WORKDIR /app
RUN useradd --system --uid 10001 --create-home appuser \
    && mkdir -p /app/uploads \
    && if [ "$SERVICE" = payment-services ]; then mkdir -p /app/uploads/payment-proofs; fi \
    && chown -R appuser:appuser /app
COPY --from=build --chown=appuser:appuser /workspace/${SERVICE}/target/${SERVICE}-0.0.1-SNAPSHOT.jar /app/app.jar
ENV SERVER_PORT=8080
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70.0"
USER appuser
# Checks the configured HTTP listener; this is not a business-flow test.
HEALTHCHECK --interval=10s --timeout=3s --start-period=90s --retries=12 \
    CMD bash -c 'exec 3<>/dev/tcp/127.0.0.1/${SERVER_PORT}'
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
