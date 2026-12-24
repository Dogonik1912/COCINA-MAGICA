# COCINA MÁGICA

Aplicación culinaria para descubrir qué cocinar con los ingredientes disponibles en casa, reconocer productos envasados y organizar la cocina diaria.

## Funciones
- Ingreso manual de ingredientes y sugerencias.
- Reconocimiento visual orientativo de algunos alimentos comunes en el dispositivo.
- Lectura OCR de etiquetas y consulta de códigos de barras.
- Catálogo colaborativo Open Food Facts con búsqueda orientada a Argentina.
- Recetas del catálogo y recetas personalizadas por combinación de ingredientes.
- Favoritos e historial de recetas persistentes en el dispositivo.
- Ajuste orientativo de cantidades y porciones.
- Lista de compras persistente.
- Preparación paso a paso, sustituciones orientativas y opciones para compartir.
- Filtros por categoría, dificultad, tiempo máximo y favoritos.
- Diseño adaptable a móviles y computadoras.

## Límites del reconocimiento
El detector visual actual está basado en clases generales de objetos y no identifica de forma fiable todos los alimentos, cortes de carne ni el contenido de envases. La lectura de etiquetas y el código de barras amplían el reconocimiento de productos envasados, pero Open Food Facts es un catálogo colaborativo y puede no contener todos los productos locales. El usuario debe confirmar las coincidencias antes de agregarlas.

## Desarrollo y verificación
Requiere Node.js 22 o superior.

```bash
npm install
npm run dev
npm run typecheck
npm run build
npm audit --audit-level=high
```

La adaptación Android se realizará después de superar las pruebas de calidad, privacidad, compatibilidad y accesibilidad. La versión web se mantiene como producto principal.
