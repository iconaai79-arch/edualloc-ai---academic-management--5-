import * as ftp from "basic-ftp";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function uploadShowcaseToRoot() {
    const client = new ftp.Client();
    client.ftp.verbose = true;

    const host = process.env.FTP_HOST || "da12.host-ww.net";
    const user = process.env.FTP_USER || "eduaico1";
    const password = process.env.FTP_PASSWORD || "A]i7s4v[5qZP5S";
    const secure = process.env.FTP_SECURE === "true";

    const distShowcaseDir = path.join(__dirname, "..", "dist-showcase");
    const showcaseDir = path.join(__dirname, "..", "showcase");
    const distDir = path.join(__dirname, "..", "dist");

    let localDir = distShowcaseDir;
    const hasDistShowcase = fs.existsSync(distShowcaseDir) && fs.existsSync(path.join(distShowcaseDir, "index.html"));
    const showcaseFiles = fs.existsSync(showcaseDir) ? fs.readdirSync(showcaseDir).filter(f => f !== ".keep") : [];

    if (!hasDistShowcase) {
        if (showcaseFiles.length > 0) {
            localDir = showcaseDir;
        } else if (fs.existsSync(distDir) && fs.existsSync(path.join(distDir, "index.html"))) {
            localDir = distDir;
        } else {
            console.error("No built Showcase found in dist-showcase/, showcase/, or dist/. Run `npm run build:showcase` first.");
            process.exit(1);
        }
    }

    try {
        console.log(`Connecting to FTP server ${host} as ${user}...`);
        await client.access({
            host,
            user,
            password,
            secure,
        });

        console.log("Connected successfully!");

        let remotePathToUse = process.env.FTP_REMOTE_DIR || "";
        if (!remotePathToUse) {
            const list = await client.list("/");
            const isDomainsDir = list.find(item => item.name === "domains");
            const isPublicHtmlDir = list.find(item => item.name === "public_html");

            if (isDomainsDir) {
                const domainsList = await client.list("/domains");
                const preferredDomain = domainsList.find(
                    d => (d.type === 2 || d.isDirectory) && /eduai\.co\.ke/i.test(d.name)
                );
                const firstDomain = preferredDomain || domainsList.find(d => d.type === 2 || d.isDirectory);
                if (firstDomain) {
                    remotePathToUse = `/domains/${firstDomain.name}/public_html`;
                }
            }
            if (!remotePathToUse && isPublicHtmlDir) {
                remotePathToUse = "/public_html";
            }
            if (!remotePathToUse) {
                remotePathToUse = "/public_html";
            }
        }

        console.log(`Ensuring remote webroot exists (preserving .well-known & existing folders): ${remotePathToUse}`);
        await client.ensureDir(remotePathToUse);

        console.log(`Uploading contents of ${localDir} to ${remotePathToUse}...`);
        await client.uploadFromDir(localDir);

        console.log("Showcase deployment to www.eduai.co.ke completed successfully!");
    } catch (err) {
        console.error("FTP upload failed:", err?.message || err);
        process.exitCode = 1;
    } finally {
        client.close();
    }
}

uploadShowcaseToRoot();
