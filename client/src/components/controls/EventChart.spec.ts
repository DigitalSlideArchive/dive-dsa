/// <reference types="vitest/globals" />
import { mount } from '@vue/test-utils';
import EventChart from './EventChart.vue';

describe('EventChart', () => {
  it('redraws its bars when the width changes after mounting', async () => {
    const fillRect = vi.fn();
    const ctx = {
      fillRect,
      clearRect: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      fillStyle: '',
      strokeStyle: '',
    };
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    const wrapper = mount(EventChart, {
      props: {
        startFrame: 0,
        endFrame: 100,
        maxFrame: 100,
        clientWidth: 400,
        clientHeight: 80,
        data: {
          muted: false,
          values: [{
            id: 1, name: 'Track 1', type: 'Blood', color: '#ff0000', selected: false, range: [10, 20], markers: [],
          }],
        },
      },
    });
    expect(fillRect).toHaveBeenCalledTimes(1);

    await new Promise((done) => { setTimeout(done, 30); });
    await wrapper.setProps({ clientWidth: 300 });
    expect(fillRect).toHaveBeenCalledTimes(2);

    wrapper.unmount();
    getContext.mockRestore();
  });
});
