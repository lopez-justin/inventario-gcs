# Inventario de equipos tecnológicos UG

Laboratorio académico con datos ficticios. Primero se prepara la infraestructura
con la aplicación de salud proporcionada; después se desarrolla el inventario.
El almacenamiento es en memoria: no es un sistema institucional de producción.

## Infraestructura proporcionada

Requisitos del agente Linux dedicado: Ubuntu 24.04 x64, Node 24.22.2/npm 11.19.1,
Git, Docker Engine, curl, jq y flock. El usuario del runner tiene acceso a Docker.
El runner privado utiliza las etiquetas self-hosted, linux, x64, gcs-lab.
Los trabajos de PR se ejecutan únicamente en runners alojados de GitHub.

1. Registrar el runner y habilitar Actions antes de enviar el starter.
2. El primer push de este proyecto a main ejecuta CI y conserva una imagen.
3. Desde la raíz del repositorio, con `main` actualizada, crear la rama `develop` y publicarla. Para la primera creación, ejecutar:

   ```bash
   git switch main
   git pull --ff-only origin main
   git switch -c develop
   git push -u origin develop
   ```

   El push de `develop` ejecuta CI y entrega el starter a staging.
4. En Actions, abrir el run exitoso de push/main y copiar su número y SHA completo.
5. Abrir «Promover candidato de main» → Run workflow, rama main. Introducir run_id,
   SHA, entorno staging y confirmación PROMOVER. Esperar comprobación correcta.
6. Repetir con el MISMO run_id y SHA, ahora entorno production. No se reconstruye.

Si Actions se habilitó después del push inicial, un commit vacío expresamente
identificado como comprobación de infraestructura y su push generan un nuevo run.
No se considera ejecutado un workflow solo por existir su archivo.

CI comprueba dependencias, lint y pruebas. Cada push a develop/main construye una
sola imagen y guarda cinco archivos bajo un artefacto inmutable de ese run.
La promoción valida repositorio, workflow, evento push, rama main, éxito, run_id,
SHA, checksums e ID de imagen. Producción exige que ese mismo candidato siga
comprobado en staging. No requiere crear un PAT: usa el token temporal de Actions.
La autorización manual es entrega continua; no se presenta como despliegue
continuo automático a producción. Las reglas de revisión y environments dependen
del plan y configuración del repositorio; no se presume que estén habilitadas.

| Entorno | Contenedor | Dirección local |
|---|---|---|
| staging | gcs-v4-staging | http://127.0.0.1:3001 |
| production (simulación de aula) | gcs-v4-prod | http://127.0.0.1:3002 |

## Desarrollo posterior

Crear feature/registro-equipos desde develop. Incorporar las etapas del taller
(pruebas, backend, interfaz) y revisar un PR feature→develop. Tras CI y revisión,
Squash and merge hacia develop entrega a staging. Después revisar un PR
develop→main; Create a merge commit conserva la integración y genera un candidato
main. Promoverlo manualmente a staging y luego a producción usando el mismo run.
Conservar develop. Si main→develop no tiene cambios de archivos para un PR,
sincronizar la historia con git merge --ff-only origin/main desde develop,
y subir develop después de la promoción. No afirmar que hubo una revisión remota
cuando solo se ejecutaron comandos locales.

## Contrato del inventario

RF-01: POST /productos con JSON {"nombre":"Router Wi-Fi","stock":5} responde
201 con {"id":1,"nombre":"Router Wi-Fi","stock":5}. nombre es texto, se recorta
con trim y contiene 1–100 puntos de código; stock es número entero de 0 a
2147483647, sin convertir cadenas numéricas. Los errores tienen
{"error":{"codigo":"VALIDACION","mensaje":"..."}}. Se conservan errores 400,
404, 413 y 415, y límite JSON de 16 KiB del ejemplo anterior.
RF-02: GET /productos responde un array. Cada instancia empieza vacía.
RF-03: GET /productos/stock-bajo?umbral=5 responde equipos con stock <= umbral.
El umbral es decimal entero canónico 0–2147483647; por defecto 5. Un valor
inválido o repetido responde 400. La interfaz web final se abre en /.

## Operaciones locales verificables

npm ci
npm run lint
npm run test:coverage
npm start

GET /health responde {"estado":"ok","revision":"local"} al iniciar fuera de Docker.
La fase infraestructura todavía no incorpora /productos ni el formulario.

Construir: bash scripts/build-image.sh SHA_COMPLETO main RUN_ID_POSITIVO dist
Promover staging: bash scripts/deploy.sh staging dist SHA_COMPLETO RUN_ID main
Promover production: bash scripts/deploy.sh production dist SHA_COMPLETO RUN_ID main
Recuperar: bash scripts/rollback.sh ENTORNO SHA_ACTUAL

Los recibos actual/previous se conservan por entorno en
~/.local/state/gcs-v4/gcs-v4. Una recuperación usa la imagen anterior comprobada,
sin construir. También comprueba salud y API. Memoria del inventario no equivale
a persistencia de datos. No se borran contenedores que pertenezcan a otro recurso.
Una entrega fallida intenta restaurar la anterior y comprueba el resultado;
un mensaje de intento no acredita recuperación.

Para una prueba de host aislada, usar GCS_NAMESPACE=gcs-v4-qa,
GCS_STATE_DIR en una carpeta propia de evidencias y el último argumento de puerto
13401 para staging o 13402 para production. No cambiar servicios ajenos.

Fuentes: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
https://github.com/actions/download-artifact
https://github.com/actions/upload-artifact
https://docs.docker.com/reference/cli/docker/container/run/

Jest mide cobertura del servidor; no ejecuta el JavaScript del navegador. Las
interacciones de la interfaz se comprueban en el recorrido real del taller.
La auditoría de producción se distingue de las advertencias de herramientas de
desarrollo. No ejecutar npm audit fix --force sin evaluar sus cambios de API.
