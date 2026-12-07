import {
  BlobSASPermissions,
  BlobServiceClient,
  StorageSharedKeyCredential,
  generateBlobSASQueryParameters,
} from "@azure/storage-blob";

const CONTAINER_NAME =
  process.env.AZURE_STORAGE_CONTAINER_NAME || "materials";

let containerInitialized = false;

function getConnectionConfig() {
  const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;
  if (!connectionString) {
    const error = new Error(
      "AZURE_STORAGE_CONNECTION_STRING is not configured"
    );
    error.statusCode = 500;
    throw error;
  }

  let accountName = "";
  let accountKey = "";

  for (const part of connectionString.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim().toLowerCase();
    const value = part.slice(eqIndex + 1).trim();
    if (key === "accountname") accountName = value;
    if (key === "accountkey") accountKey = value;
  }

  if (!accountName || !accountKey) {
    const error = new Error(
      "AZURE_STORAGE_CONNECTION_STRING must include AccountName and AccountKey"
    );
    error.statusCode = 500;
    throw error;
  }

  return { connectionString, accountName, accountKey };
}

async function getContainerClient() {
  const { connectionString } = getConnectionConfig();
  const blobServiceClient =
    BlobServiceClient.fromConnectionString(connectionString);
  const containerClient =
    blobServiceClient.getContainerClient(CONTAINER_NAME);

  if (!containerInitialized) {
    await containerClient.createIfNotExists();
    containerInitialized = true;
  }

  return containerClient;
}

export async function uploadBlob(blobPath, buffer, contentType) {
  const containerClient = await getContainerClient();
  const blockBlobClient = containerClient.getBlockBlobClient(blobPath);

  await blockBlobClient.uploadData(buffer, {
    blobHTTPHeaders: {
      blobContentType: contentType || "application/octet-stream",
    },
  });
}

export async function getBlobDownloadSasUrl(
  blobPath,
  originalFileName,
  expiresInSeconds = 60
) {
  const { accountName, accountKey } = getConnectionConfig();
  const containerClient = await getContainerClient();
  const blockBlobClient = containerClient.getBlockBlobClient(blobPath);

  const credential = new StorageSharedKeyCredential(accountName, accountKey);
  const safeDispositionName = (originalFileName || "download").replace(
    /["\r\n]/g,
    "_"
  );

  const sasToken = generateBlobSASQueryParameters(
    {
      containerName: CONTAINER_NAME,
      blobName: blobPath,
      permissions: BlobSASPermissions.parse("r"),
      expiresOn: new Date(Date.now() + expiresInSeconds * 1000),
      contentDisposition: `attachment; filename="${safeDispositionName}"`,
    },
    credential
  ).toString();

  return `${blockBlobClient.url}?${sasToken}`;
}

export async function deleteBlob(blobPath) {
  const containerClient = await getContainerClient();
  const blockBlobClient = containerClient.getBlockBlobClient(blobPath);
  await blockBlobClient.deleteIfExists();
}
