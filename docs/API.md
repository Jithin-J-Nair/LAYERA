# API Reference (implemented)

Base prefix `/api/v1`; JSON responses wrap successful data as `{data,meta}` and errors as `{error:{code,message}}`.

- `GET /health`
- `GET /facilities`, `GET /facilities/:id`, `GET /facilities/:id/levels`, `GET /facilities/:id/spaces?levelId=`, `GET /facilities/:id/routing-graph`
- `GET /places?q=&facilityId=&level=&limit=`, `GET /places/:id`
- `POST /routes/calculate` body `{facilityId?,from,to,mode?,alternatives?}`
- `GET /scene/:facilityId/manifest`, `GET /scene/:facilityId/levels/:levelId`
- `GET /sources`, `POST /assistant/chat`
- Admin bearer-token endpoints: `POST /auth/login`, facility create/update, place create/update, floorplan metadata registration/status, publish, analytics and audit logs.

Admin credentials use `ADMIN_EMAIL` and bcrypt `ADMIN_PASSWORD_HASH`; production also requires `JWT_SECRET` of at least 32 chars. CORS origins use `CORS_ORIGINS`. API request docs are partial; OpenAPI generation is not yet wired. Admin data persistence currently uses local JSON; PostGIS migration is a schema artifact only.
