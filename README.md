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

Una cuenta tiene **varios perfiles**: "Yo" y cada familiar (hijos, padres, pareja...). Arriba de cada sección
se elige de quién son los datos.

En la portada está el botón **"Ver con datos de ejemplo"** para probar la app con una familia ficticia.

## Tecnología

- [Vite](https://vite.dev) + React + TypeScript
- React Router para las secciones
- Supabase (base de datos y autenticación). Por ahora los datos se guardan en el navegador
  (`src/lib/store.ts`) con los mismos nombres de tabla que tendrá Supabase.
- Despliegue en Vercel (`vercel.json` redirige todas las rutas a la app).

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
