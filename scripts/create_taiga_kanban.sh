#!/usr/bin/env bash

set -Eeuo pipefail
umask 077

if [[ $- == *x* ]]; then
  printf '%s\n' "Refusing to run with shell tracing enabled; it can expose credentials." >&2
  exit 2
fi

readonly API_BASE="https://api.taiga.io/api/v1"
readonly PROJECT_NAME="RuedAlerta - TA-2.2.2 Kanban"
readonly PROJECT_MARKER="TA-2.2.2 Kanban setup"
readonly REPOSITORY_URL="https://github.com/juanse-campana/RuedAlerta"

TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/taiga-kanban.XXXXXX")
chmod 700 "$TMP_DIR"
readonly REQUEST_FILE="$TMP_DIR/request.json"
readonly RESPONSE_FILE="$TMP_DIR/response.json"
readonly AUTH_REQUEST_FILE="$TMP_DIR/auth-request.json"
readonly AUTH_RESPONSE_FILE="$TMP_DIR/auth-response.json"
readonly AUTH_CONFIG_FILE="$TMP_DIR/curl-auth.conf"

AUTH_TOKEN=""
PROJECT_ID=""
PROJECT_PERMALINK=""
CURRENT_STEP="preflight"
CREATED_STORIES=0
COMPLETED_REFS=""
WRITE_ATTEMPTED=false
CONFIGURED_STATUSES=0

cleanup() {
  unset AUTH_TOKEN TAIGA_PASSWORD
  rm -rf "$TMP_DIR"
}

on_exit() {
  local exit_code=$?
  if [[ $exit_code -ne 0 && "$WRITE_ATTEMPTED" == true ]]; then
    printf '\nPartial Taiga setup detected.\n' >&2
    printf 'Project ID: %s\n' "${PROJECT_ID:-unknown; creation outcome may need inspection}" >&2
    [[ -n "$PROJECT_PERMALINK" ]] && printf 'Project URL: %s\n' "$PROJECT_PERMALINK" >&2
    printf 'Last step: %s\n' "$CURRENT_STEP" >&2
    printf 'Statuses confirmed configured: %s of 6\n' "$CONFIGURED_STATUSES" >&2
    printf 'User stories confirmed created: %s\n' "$CREATED_STORIES" >&2
    [[ -n "$COMPLETED_REFS" ]] && printf 'Completed story IDs: %s\n' "$COMPLETED_REFS" >&2
    printf 'Do not rerun blindly. Inspect this project in Taiga first; this script never deletes or rolls back data.\n' >&2
  fi
  cleanup
}
trap on_exit EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

fail() {
  printf 'Error: %s\n' "$1" >&2
  exit 1
}

require_command() {
  command -v "$1" >/dev/null 2>&1 || fail "Required command not found: $1"
}

api_request() {
  local method="$1"
  local path="$2"
  local body="${3-}"
  local extra_header="${4-}"
  local http_code
  local -a curl_args

  : > "$RESPONSE_FILE"
  curl_args=(--silent --show-error --connect-timeout 15 --max-time 60
    --output "$RESPONSE_FILE" --write-out '%{http_code}'
    --request "$method" --config "$AUTH_CONFIG_FILE"
    --header "Content-Type: application/json")

  if [[ -n "$extra_header" ]]; then
    curl_args+=(--header "$extra_header")
  fi
  if [[ -n "$body" ]]; then
    printf '%s' "$body" > "$REQUEST_FILE"
    curl_args+=(--data-binary "@$REQUEST_FILE")
  fi

  if ! http_code=$(curl "${curl_args[@]}" "$API_BASE$path"); then
    printf 'Taiga request did not complete at %s. The outcome may be uncertain.\n' "$path" >&2
    return 1
  fi
  if [[ ! "$http_code" =~ ^2[0-9][0-9]$ ]]; then
    printf 'Taiga returned HTTP %s for %s. Response body was withheld.\n' "$http_code" "$path" >&2
    return 1
  fi
  cat "$RESPONSE_FILE"
}

read_nonempty() {
  local prompt="$1"
  local value=""
  while [[ -z "$value" ]]; do
    read -r -p "$prompt" value
  done
  printf '%s' "$value"
}

select_role() {
  local roles_json="$1"
  local filter="$2"
  local selected=""
  local role_id

  printf '%s\n' "Available roles:" >&2
  jq -r --arg filter "$filter" '
    .[]
    | select($filter == "all" or .computable == true)
    | "\(.id)\t\(.name)\tcomputable=\(.computable)"
  ' <<< "$roles_json" >&2

  while :; do
    read -r -p "Enter the role ID to use: " selected
    if [[ "$selected" =~ ^[0-9]+$ ]] && jq -e --argjson id "$selected" --arg filter "$filter" '
      any(.[]; .id == $id and ($filter == "all" or .computable == true))
    ' >/dev/null <<< "$roles_json"; then
      role_id="$selected"
      break
    fi
    printf '%s\n' "That ID is not an eligible role; choose one from the list." >&2
  done
  printf '%s' "$role_id"
}

require_command curl
require_command jq
[[ -t 0 ]] || fail "Run this script from an interactive terminal because it collects credentials and confirmation choices."

printf '%s\n' "This script creates a public Taiga project and user stories through the Taiga REST API."
printf '%s\n' "It will never ask you to paste a password or token into chat."
printf '%s\n' "Temporary request files are private to your account and removed when the script exits."
printf '\n'

TAIGA_USERNAME=$(read_nonempty "Taiga username or email: ")
read -r -s -p "Taiga password (input hidden): " TAIGA_PASSWORD
printf '\n'
[[ -n "$TAIGA_PASSWORD" ]] || fail "A password is required for the Taiga login API."

CURRENT_STEP="authenticate with Taiga"
printf '%s\n%s\n' "$TAIGA_USERNAME" "$TAIGA_PASSWORD" \
  | jq -Rn '{type: "normal", username: input, password: input}' > "$AUTH_REQUEST_FILE"
unset TAIGA_PASSWORD

AUTH_HTTP_CODE=$(curl --silent --show-error --connect-timeout 15 --max-time 60 \
  --output "$AUTH_RESPONSE_FILE" --write-out '%{http_code}' \
  --request POST --header "Content-Type: application/json" \
  --data-binary "@$AUTH_REQUEST_FILE" "$API_BASE/auth") \
  || fail "Taiga authentication request did not complete."
[[ "$AUTH_HTTP_CODE" == "200" ]] || fail "Taiga rejected the login (HTTP $AUTH_HTTP_CODE); response body withheld."

AUTH_TOKEN=$(jq -er '.auth_token | select(type == "string" and length > 0)' "$AUTH_RESPONSE_FILE") \
  || fail "Taiga login response did not contain an access token."
[[ "$AUTH_TOKEN" =~ ^[A-Za-z0-9._:-]+$ ]] || fail "Taiga returned an unexpected token format; stopping safely."
printf 'header = "Authorization: Bearer %s"\n' "$AUTH_TOKEN" > "$AUTH_CONFIG_FILE"
chmod 600 "$AUTH_CONFIG_FILE"
unset AUTH_TOKEN

CURRENT_STEP="read Taiga account"
ME_JSON=$(api_request GET "/users/me")
ME_ID=$(jq -er '.id | select(type == "number")' <<< "$ME_JSON") \
  || fail "Taiga profile response did not contain a numeric user ID."
ME_USERNAME=$(jq -er '.username | select(type == "string" and length > 0)' <<< "$ME_JSON") \
  || fail "Taiga profile response did not contain a username."
ME_LABEL=$(jq -r '.full_name // .full_name_display // .username' <<< "$ME_JSON")
printf 'Authenticated Taiga user: %s (%s)\n' "$ME_LABEL" "$ME_USERNAME"

CURRENT_STEP="check for an existing project with this name"
PROJECT_LIST=$(api_request GET "/projects?member=$ME_ID" "" "x-disable-pagination: True")
jq -e 'type == "array"' >/dev/null <<< "$PROJECT_LIST" \
  || fail "Taiga returned an unexpected project-list shape; refusing to check duplicates incompletely."
if jq -e --arg name "$(printf '%s' "$PROJECT_NAME" | tr '[:upper:]' '[:lower:]')" '
  any(.[]; ((.name // "") | ascii_downcase) == $name)
' >/dev/null <<< "$PROJECT_LIST"; then
  fail "A project named '$PROJECT_NAME' already exists in this account. Inspect it before making any changes."
fi

STORIES_JSON=$(cat <<'JSON'
[
  {"id":"RA-01","subject":"Acceder a una cuenta verificada.","module":"auth","trace":"CU-01, RF-01","estimate":5,"story":"Como persona usuaria, quiero crear mi cuenta, iniciar sesión y recuperar acceso para usar mis recursos autorizados.","criteria":"El correo se verifica antes de acceder; credenciales inválidas se rechazan; la recuperación responde sin revelar si una cuenta existe."},
  {"id":"RA-02","subject":"Consultar mis nodos.","module":"nodes","trace":"CU-02, RF-02, RF-03, RF-16, RF-20","estimate":3,"story":"Como persona usuaria, quiero ver mis nodos y su estado conocido para saber qué recursos puedo administrar.","criteria":"Solo se muestran nodos propios; el acceso cruzado se rechaza; estado desconocido no aparece como conectado."},
  {"id":"RA-03","subject":"Administrar mis vehículos.","module":"vehicles","trace":"CU-10, RF-24, RF-25","estimate":3,"story":"Como persona usuaria, quiero registrar y actualizar vehículos para organizar los nodos asociados.","criteria":"Alias y tipo se guardan; placa, marca y modelo siguen las reglas aprobadas; una placa activa duplicada se rechaza."},
  {"id":"RA-04","subject":"Configurar contactos por nodo.","module":"contacts","trace":"CU-03, RF-04, RF-29, RF-32","estimate":5,"story":"Como persona usuaria, quiero asignar mis contactos a cada nodo para definir a quién se intentará avisar.","criteria":"Solo se asignan contactos propios; una lista vacía se advierte; se distingue configuración guardada de lista aplicada al nodo."},
  {"id":"RA-05","subject":"Solicitar ubicación.","module":"location","trace":"CU-04, RF-05, RF-21","estimate":3,"story":"Como persona usuaria autorizada, quiero pedir la ubicación de un nodo para consultar la respuesta disponible.","criteria":"La solicitud se registra con requestId; respuesta y solicitud se correlacionan; no se consulta un nodo ajeno."},
  {"id":"RA-06","subject":"Reconocer ubicación ausente o antigua.","module":"location","trace":"CU-04, CU-07, RF-06, RF-11","estimate":2,"story":"Como persona usuaria, quiero distinguir una posición no disponible o antigua para no confundirla con la actual.","criteria":"La ausencia se indica claramente; una coordenada antigua muestra su hora y no se etiqueta como actual."},
  {"id":"RA-07","subject":"Registrar movimiento no autorizado.","module":"events","trace":"CU-05, RF-07, RF-15, RF-18, RF-19","estimate":5,"story":"Como persona usuaria, quiero revisar el evento de movimiento detectado por mi nodo.","criteria":"Tras definir los criterios, el evento conserva ID estable; un reenvío no duplica el registro; la vibración acordada como no incidente no genera alerta.","blocked":true,"blocked_note":"Simulación de clase: acordar con el grupo los criterios/umbrales RF-07/RF-15 antes de mover esta historia a Ready. No representa un bloqueo operacional real."},
  {"id":"RA-08","subject":"Registrar un impacto.","module":"events","trace":"CU-06, RF-08, RF-18, RF-19","estimate":3,"story":"Como persona usuaria, quiero revisar los impactos clasificados por el nodo.","criteria":"Con el criterio acordado, se registra el tipo impacto con ID estable; un reenvío no duplica el evento; no se inventan hora ni ubicación ausentes."},
  {"id":"RA-09","subject":"Registrar una caída.","module":"events","trace":"CU-06, RF-09, RF-18, RF-19","estimate":3,"story":"Como persona usuaria, quiero revisar las caídas clasificadas por el nodo.","criteria":"Con el criterio acordado, se registra el tipo caída con ID estable; un reenvío no duplica el evento; no se inventan hora ni ubicación ausentes."},
  {"id":"RA-10","subject":"Consultar historial de eventos.","module":"events","trace":"CU-08, RF-13, RF-22","estimate":3,"story":"Como persona usuaria, quiero revisar los eventos de mis nodos y su contexto conocido.","criteria":"Solo aparecen eventos autorizados; hora de recepción y ocurrencia se distinguen; se conserva el vehículo asociado cuando ocurrió el evento."},
  {"id":"RA-11","subject":"Consultar resultados conocidos de avisos.","module":"notifications","trace":"CU-07, RF-10, RF-12","estimate":3,"story":"Como persona usuaria, quiero ver qué intentos de aviso constan para entender el estado conocido.","criteria":"Se muestran canal y resultado conocido; “intentado” no significa “entregado”; el SMS simulado por Wi‑Fi se identifica como simulación."},
  {"id":"RA-12","subject":"Reasignar un nodo con confirmación.","module":"nodes","trace":"CU-10, RF-17","estimate":5,"story":"Como persona usuaria, quiero cambiar el vehículo asociado sin alterar el historial.","criteria":"La asignación anterior rige hasta el ACK de la revisión exacta; sin ACK no se confirma el cambio; un evento tardío conserva su atribución histórica."},
  {"id":"RA-13","subject":"Eliminar mis registros.","module":"lifecycle","trace":"CU-11, RF-27, RF-33","estimate":3,"story":"Como persona usuaria, quiero eliminar eventos o solicitudes propios para controlar mi historial.","criteria":"Se verifica propiedad; al eliminar un evento se borran sus intentos y se conserva la marca anti-reenvío requerida; solicitudes se eliminan por decisión del usuario."}
]
JSON
)

PROJECT_DESCRIPTION=$(cat <<EOF
Public Kanban board for the RuedAlerta semester integration project and UIDE activity TA-2.2.2.

Repository: $REPOSITORY_URL
Workflow: Backlog -> Ready -> In Progress -> Code Review -> Testing QA -> Done.
WIP policy: Ready 2, In Progress 2, Code Review 1, Testing QA 1; Backlog and Done are unlimited.

This board is a planning artifact. It does not claim that all listed capabilities are implemented or that alerts, location data, SMS/email delivery, or ECU 911 integration are guaranteed.

$PROJECT_MARKER
EOF
)

printf '\nPlanned public project: %s\n' "$PROJECT_NAME"
printf 'Repository: %s\n' "$REPOSITORY_URL"
printf 'Stories to create: %s\n' "$(jq 'length' <<< "$STORIES_JSON")"
printf 'WIP limits: Ready=2, In Progress=2, Code Review=1, Testing QA=1; Backlog/Done unlimited.\n'
printf 'All stories will initially be assigned to your authenticated Taiga account: %s (%s).\n' "$ME_LABEL" "$ME_USERNAME"
printf '%s\n' "Teammates can be added to the project later before you reassign or delegate stories."
read -r -p "Type CREATE PUBLIC PROJECT to continue: " CONFIRM_PROJECT
[[ "$CONFIRM_PROJECT" == "CREATE PUBLIC PROJECT" ]] || fail "Cancelled before any write."

CURRENT_STEP="create public project"
WRITE_ATTEMPTED=true
PROJECT_BODY=$(jq -n \
  --arg name "$PROJECT_NAME" \
  --arg description "$PROJECT_DESCRIPTION" \
  '{name: $name, description: $description, is_private: false, is_kanban_activated: true}')
PROJECT_JSON=$(api_request POST "/projects" "$PROJECT_BODY")
PROJECT_ID=$(jq -er '.id | select(type == "number")' <<< "$PROJECT_JSON") \
  || fail "Project creation response did not contain a numeric project ID."
PROJECT_SLUG=$(jq -r '.slug // empty' <<< "$PROJECT_JSON")
PROJECT_PERMALINK=$(jq -r '.permalink // empty' <<< "$PROJECT_JSON")
printf 'Created public Taiga project ID %s.\n' "$PROJECT_ID"

CURRENT_STEP="verify the new project is public with Kanban enabled"
PROJECT_STATE=$(api_request GET "/projects/$PROJECT_ID")
[[ "$(jq -r '.is_private' <<< "$PROJECT_STATE")" == "false" ]] \
  || fail "Taiga read-back did not confirm a public project; stopping before further writes."
[[ "$(jq -r '.is_kanban_activated' <<< "$PROJECT_STATE")" == "true" ]] \
  || fail "Taiga read-back did not confirm Kanban activation; stopping before further writes."
[[ -n "$PROJECT_SLUG" ]] || PROJECT_SLUG=$(jq -r '.slug // empty' <<< "$PROJECT_STATE")
if [[ -n "$PROJECT_SLUG" ]]; then
  PROJECT_PERMALINK="https://tree.taiga.io/project/$PROJECT_SLUG/kanban"
elif [[ "$PROJECT_PERMALINK" != https://* ]]; then
  PROJECT_PERMALINK=""
fi
[[ -n "$PROJECT_PERMALINK" ]] \
  || fail "Taiga did not provide a safe public board URL; inspect the created project before continuing."
printf 'Project link: %s\n' "$PROJECT_PERMALINK"

CURRENT_STEP="configure the six Kanban statuses and WIP limits"
STATUS_JSON=$(api_request GET "/userstory-statuses?project=$PROJECT_ID" "" "x-disable-pagination: True")
STATUS_COUNT=$(jq 'length' <<< "$STATUS_JSON")
[[ "$(jq -r 'type' <<< "$STATUS_JSON")" == 'array' && "$STATUS_COUNT" == "6" ]] \
  || fail "Expected six default Taiga user-story statuses after project creation; found $STATUS_COUNT. The project exists, but statuses were not changed."
STATUS_IDS=$(jq -r 'sort_by(.order) | .[].id' <<< "$STATUS_JSON")
[[ "$(printf '%s\n' "$STATUS_IDS" | wc -l | tr -d ' ')" == "6" ]] || fail "Taiga did not return six numeric status IDs."

STATUS_SPEC=$(cat <<'JSON'
[
  {"name":"Backlog","color":"#6e7781","is_closed":false,"is_archived":false,"wip_limit":null},
  {"name":"Ready","color":"#0969da","is_closed":false,"is_archived":false,"wip_limit":2},
  {"name":"In Progress","color":"#d4a72c","is_closed":false,"is_archived":false,"wip_limit":2},
  {"name":"Code Review","color":"#bf8700","is_closed":false,"is_archived":false,"wip_limit":1},
  {"name":"Testing QA","color":"#8250df","is_closed":false,"is_archived":false,"wip_limit":1},
  {"name":"Done","color":"#1a7f37","is_closed":true,"is_archived":false,"wip_limit":null}
]
JSON
)

BACKLOG_STATUS_ID=""
index=0
while IFS= read -r status_id; do
  [[ "$status_id" =~ ^[0-9]+$ ]] || fail "Taiga returned a non-numeric user-story status ID."
  index=$((index + 1))
  status_body=$(jq -c --argjson order "$index" \
    --argjson spec_index "$((index - 1))" \
    '. as $spec | {order: $order, name: $spec[$spec_index].name, color: $spec[$spec_index].color, is_closed: $spec[$spec_index].is_closed, is_archived: $spec[$spec_index].is_archived, wip_limit: $spec[$spec_index].wip_limit}' \
    <<< "$STATUS_SPEC")
  WRITE_ATTEMPTED=true
  api_request PATCH "/userstory-statuses/$status_id" "$status_body" >/dev/null
  CONFIGURED_STATUSES=$((CONFIGURED_STATUSES + 1))
  [[ "$index" -eq 1 ]] && BACKLOG_STATUS_ID="$status_id"
done <<< "$(printf '%s\n' "$STATUS_IDS")"

[[ -n "$BACKLOG_STATUS_ID" ]] || fail "Could not identify the Backlog status ID."
STATUS_CONFIRM=$(api_request GET "/userstory-statuses?project=$PROJECT_ID" "" "x-disable-pagination: True")
jq -e '
  (type == "array" and length == 6)
  and (any(.[]; .name == "Backlog" and .wip_limit == null and .is_closed == false))
  and (any(.[]; .name == "Ready" and .wip_limit == 2 and .is_closed == false))
  and (any(.[]; .name == "In Progress" and .wip_limit == 2 and .is_closed == false))
  and (any(.[]; .name == "Code Review" and .wip_limit == 1 and .is_closed == false))
  and (any(.[]; .name == "Testing QA" and .wip_limit == 1 and .is_closed == false))
  and (any(.[]; .name == "Done" and .wip_limit == null and .is_closed == true))
' >/dev/null <<< "$STATUS_CONFIRM" \
  || fail "Taiga read-back did not confirm the six requested status/WIP settings; stopping before story creation."
printf '%s\n' "Configured all six statuses and their WIP limits."

CURRENT_STEP="read story point scale"
POINTS_JSON=$(api_request GET "/points?project=$PROJECT_ID" "" "x-disable-pagination: True")
[[ "$(jq -r 'type' <<< "$POINTS_JSON")" == 'array' ]] \
  || fail "Taiga returned an unexpected point-scale shape; stopping before story creation."
declare -a POINT_ID_FOR_VALUE
for estimate in 2 3 5; do
  point_id=$(jq -r --argjson value "$estimate" \
    '[.[] | select((.value | tostring) == ($value | tostring)) | .id] | first // empty' \
    <<< "$POINTS_JSON")
  [[ "$point_id" =~ ^[0-9]+$ ]] \
    || fail "The project point scale does not include a verifiable $estimate-point value; stopping before story creation."
  POINT_ID_FOR_VALUE[$estimate]="$point_id"
done

CURRENT_STEP="read project roles"
ROLE_JSON=$(api_request GET "/roles?project=$PROJECT_ID" "" "x-disable-pagination: True")
[[ "$(jq 'type' <<< "$ROLE_JSON")" == '"array"' ]] || fail "Taiga returned an unexpected role list."
ROLE_COUNT=$(jq 'length' <<< "$ROLE_JSON")
[[ "$ROLE_COUNT" -gt 0 ]] || fail "The project has no roles; cannot assign story estimates."

printf '\n'
COMPUTABLE_COUNT=$(jq '[.[] | select(.computable == true)] | length' <<< "$ROLE_JSON")
[[ "$COMPUTABLE_COUNT" -gt 0 ]] || fail "No computable role exists for story estimates."
ESTIMATE_ROLE_ID=$(select_role "$ROLE_JSON" "computable")

CURRENT_STEP="validate the new project has no unexpected stories"
EXISTING_STORIES=$(api_request GET "/userstories?project=$PROJECT_ID" "" "x-disable-pagination: True")
[[ "$(jq -r 'type' <<< "$EXISTING_STORIES")" == 'array' ]] \
  || fail "Taiga returned an unexpected story-list shape; refusing to create duplicates."
[[ "$(jq 'length' <<< "$EXISTING_STORIES")" == "0" ]] || fail "The new project already contains user stories; refusing to create duplicates."

printf '\nAll 13 stories will initially be assigned to the authenticated Taiga user: %s (%s).\n' "$ME_LABEL" "$ME_USERNAME"
printf '%s\n' "To reassign or delegate stories later, add teammates to the Taiga project first; this script does not invite them."
printf 'Selected estimate role ID: %s\n' "$ESTIMATE_ROLE_ID"
read -r -p "Type CREATE 13 STORIES to continue: " CONFIRM_POPULATION
[[ "$CONFIRM_POPULATION" == "CREATE 13 STORIES" ]] || fail "Cancelled before creating user stories; inspect the project before deciding what to do next."

CURRENT_STEP="create the 13 user stories"
story_index=0
while IFS= read -r story; do
  story_index=$((story_index + 1))
  ref=$(jq -r '.id' <<< "$story")
  subject=$(jq -r '.subject' <<< "$story")
  module=$(jq -r '.module' <<< "$story")
  trace=$(jq -r '.trace' <<< "$story")
  estimate=$(jq -r '.estimate' <<< "$story")
  story_text=$(jq -r '.story' <<< "$story")
  criteria=$(jq -r '.criteria' <<< "$story")
  blocked=$(jq -r '.blocked // false' <<< "$story")
  blocked_note=$(jq -r '.blocked_note // ""' <<< "$story")

  description=$(printf '%s\n\nMódulo y trazabilidad: %s · %s\n\nCriterios de aceptación:\n- %s\n\nEstimación inicial: %s puntos Fibonacci. Esta estimación es propuesta para validación del grupo.' \
    "$story_text" "$module" "$trace" "$criteria" "$estimate")
  story_subject="$ref — $subject"
  point_id="${POINT_ID_FOR_VALUE[$estimate]}"
  story_body=$(jq -n \
    --arg subject "$story_subject" \
    --arg description "$description" \
    --arg module "$module" \
    --argjson project "$PROJECT_ID" \
    --argjson status "$BACKLOG_STATUS_ID" \
    --argjson assigned_to "$ME_ID" \
    --argjson estimate_role "$ESTIMATE_ROLE_ID" \
    --argjson point_id "$point_id" \
    --arg blocked_note "$blocked_note" \
    --arg blocked "$blocked" \
    '{
      project: $project,
      subject: $subject,
      description: $description,
      status: $status,
      assigned_to: $assigned_to,
      points: {($estimate_role | tostring): $point_id},
      tags: [$module, "TA-2.2.2"],
      is_blocked: ($blocked == "true"),
      blocked_note: $blocked_note
    }')

  CURRENT_STEP="create $ref"
  WRITE_ATTEMPTED=true
  story_response=$(api_request POST "/userstories" "$story_body")
  returned_subject=$(jq -r '.subject // empty' <<< "$story_response")
  [[ "$returned_subject" == "$story_subject" ]] || fail "Taiga did not confirm the expected title for $ref; inspect the project before retrying."
  CREATED_STORIES=$((CREATED_STORIES + 1))
  COMPLETED_REFS="${COMPLETED_REFS:+$COMPLETED_REFS, }$ref"
  printf 'Created %s, assigned to the authenticated user (%s).\n' "$ref" "$ME_LABEL"
done < <(jq -c '.[]' <<< "$STORIES_JSON")

[[ "$CREATED_STORIES" -eq 13 ]] || fail "Expected 13 confirmed story creations; received $CREATED_STORIES."

CURRENT_STEP="verify the public project, statuses, WIP limits, and stories"
PROJECT_VERIFY=$(api_request GET "/projects/$PROJECT_ID")
[[ "$(jq -r '.is_private' <<< "$PROJECT_VERIFY")" == "false" ]] || fail "Project read-back is not public."
STATUS_VERIFY=$(api_request GET "/userstory-statuses?project=$PROJECT_ID" "" "x-disable-pagination: True")
STORY_VERIFY=$(api_request GET "/userstories?project=$PROJECT_ID" "" "x-disable-pagination: True")

jq -e '
  (length == 6)
  and (any(.[]; .name == "Backlog" and .wip_limit == null))
  and (any(.[]; .name == "Ready" and .wip_limit == 2))
  and (any(.[]; .name == "In Progress" and .wip_limit == 2))
  and (any(.[]; .name == "Code Review" and .wip_limit == 1))
  and (any(.[]; .name == "Testing QA" and .wip_limit == 1))
  and (any(.[]; .name == "Done" and .wip_limit == null and .is_closed == true))
' >/dev/null <<< "$STATUS_VERIFY" || fail "Status/WIP read-back did not match the six-column policy."
[[ "$(jq 'length' <<< "$STORY_VERIFY")" == "13" ]] || fail "Story read-back count was not 13."

CURRENT_STEP="complete"
printf '\nTaiga Kanban setup completed and read back successfully.\n'
printf 'Project: %s\n' "$PROJECT_NAME"
printf 'Project ID: %s\n' "$PROJECT_ID"
[[ -n "$PROJECT_PERMALINK" ]] && printf 'Public board: %s\n' "$PROJECT_PERMALINK"
printf 'Stories: %s\n' "$CREATED_STORIES"
printf 'Confirmed WIP: Ready 2, In Progress 2, Code Review 1, Testing QA 1; Backlog/Done unlimited.\n'
printf '%s\n' "The WIP caps are visual warnings in Taiga; they do not prevent cards from exceeding a limit."
