# Logs

**[Open the dev logs](http://localhost:3000/d/folio-logs)** — the UI and both APIs on one page (Kubernetes setup). The
**Admin** page links to its Logs and monitoring page (`/admin/logs`, also the Logs icon in the side menu), which has with ready-made links for errors only, warnings only, all lines and each app, and a search box.

Sign in as `admin` with the password `admin`. If Grafana asks for a new password, choose **Skip**; a password changed
in Grafana is overwritten by the next deploy. To use another one, set `GRAFANA_ADMIN_PASSWORD` in the git-ignored
`.env` file (copy `.env.example`) and run `bash scripts/deploy-local-logging.sh`.

The default is for local development only: Docker Desktop also publishes port 3000 to your local network, so on a
shared network anyone who tries `admin` can read the logs.

| On the page | Use it to |
|---|---|
| **App** | show one app or all three |
| **Search** | find a request ID (`X-Request-ID`) or any text; it filters every panel |
| Time range (top right) | look back up to 30 days, including logs from before a redeploy |
| **Warnings and errors over time** | see when failures started; drag across the bars to zoom in |
| **Errors**, **Warnings**, **All logs** | read the lines; stack traces stay with their error |

`start k8s` deploys the viewer ([Grafana](https://grafana.com/oss/grafana/) with Loki and Alloy, in `k8s/logging/`);
`bash scripts/deploy-local-logging.sh` deploys it alone. The pipeline does not deploy it. GitHub shows the link too, but
it only works on the Mac that runs the cluster.

The same logs in a terminal:

```bash
bash scripts/folio-pro.sh logs k8s          # all three apps, last hour, then live
bash scripts/folio-pro.sh logs k8s errors   # only warnings, errors with stack traces and failed requests
```

Use `docker` instead of `k8s` for Docker Compose. Both backends log every request with its status and an ID in
brackets, which is also the response's `X-Request-ID` header (browser developer tools → Network). To see everything
one request did, run `kubectl logs -n dev deployment/folio-market-feed-svc | grep <id>` (or `folio-pro-api`).
These terminal commands show only the running pods' logs; the log page keeps older ones.
