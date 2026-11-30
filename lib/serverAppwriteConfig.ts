export function getServerAppwriteConfig() {
  const first = (...values: (string | undefined)[]) => values.map(value => value?.trim()).find(value => value && !value.startsWith("unconfigured_")) || "";
  return {
    endpoint: first(process.env.APPWRITE_ENDPOINT, process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT) || "https://fra.cloud.appwrite.io/v1",
    projectId: first(process.env.APPWRITE_PROJECT_ID, process.env.APPWRITE_PROJECT, process.env.NEXT_PUBLIC_APPWRITE_PROJECT, process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID) || "6abbe74100349fb57ed4",
    databaseId: first(process.env.APPWRITE_DATABASE_ID, process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID) || "timzi_hub",
    apiKey: first(process.env.APPWRITE_API_KEY),
  };
}

export function getMissingServerAppwriteConfig() {
  const config = getServerAppwriteConfig();
  return [
    ...(!config.projectId ? ["APPWRITE_PROJECT_ID (or NEXT_PUBLIC_APPWRITE_PROJECT)"] : []),
    ...(!config.databaseId ? ["APPWRITE_DATABASE_ID (or NEXT_PUBLIC_APPWRITE_DATABASE_ID)"] : []),
    ...(!config.apiKey ? ["APPWRITE_API_KEY"] : []),
  ];
}
