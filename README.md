# Healty · Historial médico de tu familia

Healty es una app web para llevar la salud de toda tu familia en un solo lugar: los medicamentos de cada
persona, las vacunas de los menores de edad y el recordatorio de citas médicas. Además guarda la información
que importa en una emergencia (alergias, padecimientos, tipo de sangre y contactos).

## Qué hace

| Sección | Para qué sirve |
| --- | --- |
| **Inicio** | Resumen del día: próximas tomas, próximas citas y vacunas pendientes de toda la familia. |
| **Mi salud** | Datos del perfil (tipo de sangre, peso, estatura), alergias, padecimientos y contactos de emergencia. |
| **Medicinas** | Medicamento, dosis y veces al día. Healty calcula la hora de cada toma y marca la siguiente. |
| **Vacunas** | Cartilla de vacunación de los menores de 18 años: dosis aplicadas, próximas dosis y dosis atrasadas. |
| **Citas** | Línea de tiempo de citas de la familia, avisos del navegador (1 día y 1 hora antes) y enlace a Google Calendar. |
| **Recetas** | Foto de una receta o caja de medicamento → Claude la lee → revisas → se guardan solos el documento, cada medicamento y el diagnóstico en el historial del paciente. |
| **Ficha médica** | Se arma sola con todo lo registrado del paciente (datos, alergias, padecimientos, tratamiento, vacunas, recetas, citas). Se puede imprimir o guardar como PDF. |

Una cuenta tiene **varios perfiles**: "Yo" y cada familiar (hijos, padres, pareja...). Arriba de cada sección
se elige de quién son los datos.

En la portada está el botón **"Ver con datos de ejemplo"** para probar la app con una familia ficticia.

## Tecnología

- [Vite](https://vite.dev) + React + TypeScript
- React Router para las secciones
- Supabase (base de datos y autenticación). Por ahora los datos se guardan en el navegador
  (`src/lib/store.ts`) con los mismos nombres de tabla que tendrá Supabase.
- Despliegue en Vercel (`vercel.json` redirige todas las rutas a la app).

## Lector de recetas (Supabase Edge Function + Claude)

```
Celular (foto) ──► app web ──► Edge Function read-prescription ──► Claude (visión)
                    ▲                                                   │
                    └──── JSON: médico, fecha, diagnóstico, medicamentos ┘
```

- La app reduce la foto a 1600 px y la manda a `supabase/functions/read-prescription`.
- La función llama a Claude (`claude-opus-5-5`) con *structured outputs*: la respuesta siempre trae
  el mismo JSON (médico, especialidad, fecha, diagnóstico y medicamentos con dosis, veces al día y días).
- La clave de Anthropic vive solo en Supabase como secreto, nunca en el navegador.
- Antes de guardar, el usuario revisa y corrige cada dato (la letra a mano puede leerse mal).

Configuración:

```bash
# 1. Base de datos: pega supabase/schema.sql en Supabase → SQL Editor → Run
# 2. Función y su secreto
npx supabase login
npx supabase link --project-ref TU-PROYECTO
npx supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
npx supabase functions deploy read-prescription
# 3. Variables de la app web: copia .env.example como .env (y en Vercel)
```

## Correr en tu computadora

```bash
npm install
npm run dev      # abre http://localhost:5173
npm run build    # versión de producción en dist/
```

## Estructura

```
src/
  main.tsx              rutas de la app
  index.css             sistema de diseño "Dark Healthcare"
  components/           Layout (navegación), formularios, iconos y piezas de interfaz
  pages/                Inicio, Mi salud, Medicinas, Vacunas, Citas
  lib/
    types.ts            modelos de datos (mismos campos que las tablas)
    store.ts            capa de datos
    dates.ts            edad, horarios de tomas, fechas relativas
    reminders.ts        avisos de citas
    demo.ts             datos de ejemplo
```

## Próximos pasos

- Guardar los datos en Supabase con inicio de sesión.
- Perfil de emergencia público: un enlace por perfil que se abre al tocar una etiqueta NFC o escanear un QR
  con el celular.
