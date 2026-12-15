import { Client } from "@elastic/elasticsearch";
import { logger } from "./logger";
import { env } from "./env";

type ElasticsearchErrorInfo = {
  errorName: string;
  errorCode?: string;
};

function getErrorInfo(error: unknown): ElasticsearchErrorInfo {
  if (!(error instanceof Error)) {
    return { errorName: "UnknownError" };
  }

  const code =
    "code" in error && typeof error.code === "string"
      ? error.code
      : undefined;
  return {
    errorName: error.name,
    ...(code ? { errorCode: code } : {}),
  };
}

export const elasticsearchClient = env.ELASTICSEARCH_URL
  ? new Client({
      node: env.ELASTICSEARCH_URL,
      maxRetries: 0,
      requestTimeout: 5_000,
    })
  : null;

let connectionCheckInProgress = false;

elasticsearchClient?.diagnostic.on("response", (error) => {
  if (error && !connectionCheckInProgress) {
    logger.error(
      {
        event: "elasticsearch.request.failed",
        ...getErrorInfo(error),
      },
      "Elasticsearch request failed",
    );
  }
});

export async function verifyElasticsearchConnection(): Promise<boolean> {
  if (!elasticsearchClient) {
    logger.warn(
      { event: "elasticsearch.connection.disabled" },
      "Elasticsearch is not configured; continuing without Elasticsearch",
    );
    return false;
  }

  connectionCheckInProgress = true;
  try {
    const health = await elasticsearchClient.cluster.health({
      timeout: "5s",
    });
    logger.info(
      {
        event: "elasticsearch.connection.ready",
        clusterStatus: health.status,
      },
      "Elasticsearch connection verified",
    );
    return true;
  } catch (error) {
    logger.error(
      {
        event: "elasticsearch.connection.failed",
        ...getErrorInfo(error),
      },
      "Elasticsearch is unavailable; the API will continue without Elasticsearch",
    );
    return false;
  } finally {
    connectionCheckInProgress = false;
  }
}

export async function closeElasticsearchClient(): Promise<void> {
  if (!elasticsearchClient) return;

  try {
    await elasticsearchClient.close();
    logger.info(
      { event: "elasticsearch.client.closed" },
      "Elasticsearch client shut down",
    );
  } catch (error) {
    logger.error(
      {
        event: "elasticsearch.client.close.failed",
        ...getErrorInfo(error),
      },
      "Elasticsearch client shutdown failed",
    );
    throw new Error("Elasticsearch client shutdown failed");
  }
}