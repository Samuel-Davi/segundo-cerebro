import { makeStore } from './store';
import { panelClosed, panelOpened, selectPanel } from './ui-slice';

describe('ui slice', () => {
  it('opens and closes panels by id only', () => {
    const store = makeStore();
    store.dispatch(panelOpened({ type: 'theme-form', id: 't1' }));
    expect(selectPanel(store.getState())).toEqual({ type: 'theme-form', id: 't1' });
    store.dispatch(panelClosed());
    expect(selectPanel(store.getState())).toBeNull();
  });
});
