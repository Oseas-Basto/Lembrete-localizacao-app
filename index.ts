// A tarefa de geofencing precisa ser definida no escopo global, antes de
// qualquer componente: quando o iOS relança o app em segundo plano por uma
// entrada/saída de região, só este registro é executado.
import './src/lib/backgroundTask';

import { registerRootComponent } from 'expo';

import App from './App';

registerRootComponent(App);
