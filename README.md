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

El fitxer `.env.example` serveix de plantilla per crear el fitxer `.env`. `DB_HOST`, `PORT` i `NODE_ENV` són opcionals i no hi surten.

| Variable                            | Descripció                                                     |
| ----------------------------------- | -------------------------------------------------------------- |
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Credencials de PostgreSQL                                      |
| `DB_HOST`, `DB_PORT`                | Adreça de la base de dades (per defecte `localhost` i `5432`)  |
| `FRONTEND_URL`                      | Origen autoritzat del frontend (CORS)                          |
| `JWT_SECRET`                        | Clau per signar les sessions; mínim 32 caràcters               |
| `JWT_EXPIRES_IN`                    | Durada de la sessió (per defecte `8h`)                         |
| `TRUST_PROXY`                       | `true` només si hi ha un servidor intermediari davant de l'API |
| `NODE_ENV`                          | Amb `production`, la cookie de sessió només s'envia per HTTPS  |
| `PORT`                              | Port de l'API (per defecte `3000`)                             |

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
