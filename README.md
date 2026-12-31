# Sa Gatonera – Backend

API REST de l'aplicació web d'adopció de gats de Sa Gatonera, una associació de Blanes dedicada a la protecció i cura dels gats. Forma part d'un Treball Final de Màster (Màster universitari en Desenvolupament de Llocs i Aplicacions Web, UOC).

Aquest repositori conté només el backend. El frontend (Angular) és en un repositori independent: `sa-gatonera-frontend`.

## Tecnologies

- NestJS (TypeScript)
- TypeORM
- PostgreSQL
- Docker
- Swagger

## Requisits

- Node.js 24 (versió 24.15 o superior)
- npm
- Docker Desktop

## Posada en marxa

1. Instal·lar les dependències:

   ```bash
   npm install
   ```

2. Crear el fitxer de configuració a partir de la plantilla:

   ```bash
   cp .env.example .env
   ```

   Canviar `DB_PASSWORD` i substituir `JWT_SECRET` per una cadena aleatòria pròpia d'almenys 32 caràcters (la d'exemple és pública i no és segura). El fitxer `.env` no s'ha de pujar al repositori.

3. Amb Docker Desktop en marxa, iniciar la base de dades:

   ```bash
   docker compose up -d
   ```

4. Executar les migracions:

   ```bash
   npm run migration:run
   ```

5. Carregar les dades d'exemple (només per a desenvolupament; si es torna a executar, sobreescriu els gats d'exemple):

   ```bash
   npm run seed
   ```

6. Crear un usuari per accedir al _backoffice_:

   ```bash
   npm run user:create -- --email admin@exemple.cat --name "Administrador" --role admin
   ```

   Rols disponibles: `admin`, `cat_manager`, `request_manager` i `content_manager`. L'accés al _backoffice_ és a `/admin/login` del frontend.

   La contrasenya (entre 10 i 128 caràcters) es demana dues vegades per terminal.

7. Iniciar el servidor:

   ```bash
   npm run start:dev
   ```

   L'API estarà disponible a `http://localhost:3000/api`.

   La documentació de l'API es pot consultar a `http://localhost:3000/api/docs`.

## Variables d'entorn

El fitxer `.env.example` serveix de plantilla per crear el fitxer `.env`. `DB_HOST`, `PORT`, `NODE_ENV` i `SWAGGER_ENABLED` són opcionals i no hi surten.

| Variable                            | Descripció                                                                          |
| ----------------------------------- | ----------------------------------------------------------------------------------- |
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Credencials de PostgreSQL                                                           |
| `DB_HOST`, `DB_PORT`                | Adreça de la base de dades (per defecte `localhost` i `5432`)                       |
| `FRONTEND_URL`                      | Origen autoritzat del frontend (CORS)                                               |
| `JWT_SECRET`                        | Clau per signar les sessions; mínim 32 caràcters                                    |
| `JWT_EXPIRES_IN`                    | Durada de la sessió (per defecte `8h`)                                              |
| `TRUST_PROXY`                       | Nombre de proxies de confiança davant de l'API (`1` amb Caddy); sense definir, cap. |
| `NODE_ENV`                          | Amb `production`, la cookie de sessió només s'envia per HTTPS                       |
| `PORT`                              | Port de l'API (per defecte `3000`)                                                  |
| `SWAGGER_ENABLED`                   | Publica `/api/docs`; si no es defineix, només fora de producció                     |

## Comandes disponibles

| Comanda                    | Descripció                                                                   |
| -------------------------- | ---------------------------------------------------------------------------- |
| `npm run start:dev`        | Inicia el servidor en mode desenvolupament                                   |
| `npm run build`            | Compila el projecte                                                          |
| `npm run migration:run`    | Executa les migracions pendents                                              |
| `npm run migration:revert` | Reverteix l'última migració                                                  |
| `npm run seed`             | Carrega les dades d'exemple                                                  |
| `npm test`                 | Executa els tests unitaris                                                   |
| `npm run test:e2e`         | Executa els tests d'extrem a extrem (cal `.env` i la base de dades en marxa) |
| `npm run lint`             | Revisa el codi amb oxlint                                                    |
| `npm run user:create`      | Crea un usuari del _backoffice_                                              |

## Base de dades

Per consultar les dades es pot utilitzar pgAdmin amb la connexió `localhost`, port `5432` i les credencials configurades al fitxer `.env`.

Per aturar el contenidor sense eliminar les dades:

```bash
docker compose down
```

## Desplegament en producció

En un VPS Ubuntu amb Docker Engine i el _plugin_ Docker Compose. El DNS de `API_DOMAIN` ha d'apuntar al servidor i els ports 80 i 443 han d'estar oberts. Totes les comandes s'executen des de la carpeta del backend.

Configurar (només la primera vegada) i omplir els valors:

```bash
cp .env.production.example .env.production
chmod 600 .env.production
nano .env.production
```

Aixecar els serveis:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
```

Executar les migracions (també insereixen les característiques dels gats):

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml exec backend npm run migration:run:prod
```

Crear l'usuari administrador (la contrasenya es demana per terminal). Dins del contenidor s'utilitza `user:create:prod`, la versió compilada de `user:create`:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml exec backend npm run user:create:prod -- --email admin@exemple.cat --name "Administrador" --role admin
```

Carregar els gats de demostració (opcional). Insereix 22 gats amb les seves característiques i copia les fotos al volum `uploads`:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml exec backend npm run seed:prod
```

Si ja hi ha algun gat a la base de dades, no carrega res. Per afegir igualment els gats de demostració que falten, cal afegir `-- --force` al final de la comanda. Els gats existents no es modifiquen mai; un gat amb el mateix identificador d'URL (`slug`) que un de demostració fa que aquest no s'insereixi.

Per esborrar els gats de demostració: entrar a `/admin/cats` del frontend amb un usuari `admin` o `cat_manager`, prémer la icona de la paperera de cada gat i confirmar amb **Eliminar**. També s'esborren les seves fotos. Un gat amb sol·licituds d'adopció no es pot eliminar: cal esborrar abans les sol·licituds o canviar l'estat del gat. La llista no distingeix els gats de demostració dels reals; els noms són a `src/database/seeds/cats.seed.ts`.

Veure els registres:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml logs -f --tail=100
```

Actualitzar a una versió nova:

```bash
git pull
docker compose --env-file .env.production -f docker-compose.prod.yml build backend
docker compose --env-file .env.production -f docker-compose.prod.yml run --rm backend npm run migration:run:prod
docker compose --env-file .env.production -f docker-compose.prod.yml up -d
```

Si ha canviat el `Caddyfile`, cal afegir `docker compose --env-file .env.production -f docker-compose.prod.yml restart caddy`.

La base de dades, les imatges i els certificats es guarden en volums de Docker. **No** s'ha d'executar `down -v`, perquè els esborra.

El frontend crida `/api` i `/uploads` en el seu propi domini. Al repositori `sa-gatonera-frontend`, les redireccions de `netlify.toml` ja estan actives amb el servidor real, així que no cal descomentar ni substituir res. La cookie de sessió és `Secure` i `SameSite=Strict`, per tant el _backoffice_ necessita aquest _proxy_ i HTTPS.
