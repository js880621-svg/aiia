// 새 판을 받지 못했을 때 다시 받아 보는 시간표.
//
// 앱을 열거나 앱으로 돌아온 순간에 연결이 아직 잡히지 않았거나 느리면, 서비스 워커는 저장해 둔 판으로 답한다(sw.js).
// 그대로 두면 새 판이 올라와 있어도 화면은 어제 판에 머문다. 그래서 조금 뒤에 몇 번 더 받아 본다.
// 시계와 "받아 보는 일"은 바깥에서 받는다(테스트에서 가짜로 바꿀 수 있게).

// 다시 받아 보기까지 기다리는 시간(ms). 잠깐 끊긴 연결은 몇 초면 돌아오므로 처음은 짧게, 그 뒤로는 길게 잡는다.
export const RETRY_DELAYS = [4000, 15000, 60000];
// 그래도 받지 못하면 이 간격으로 계속 받아 본다. 연결이 오래 끊겼다가 돌아와도 브라우저가 알려 주지 않는 일이 있어서
// (지하철, 약한 신호), 그만두면 앱을 켜 둔 동안 내내 어제 판에 머문다. 한 번에 작은 요청 하나라 부담은 거의 없다.
export const RETRY_TAIL = 5 * 60 * 1000;

/**
 * @param {object} options
 * @param {number[]} [options.delays] 처음 몇 번의 기다리는 시간(ms)
 * @param {number} [options.tail] 그 뒤로 되풀이하는 간격(ms)
 * @param {(task: () => void, ms: number) => unknown} options.schedule ms 뒤에 task를 실행하도록 걸어 두고, 취소할 때 쓸 값을 돌려준다
 * @param {(id: unknown) => void} options.cancel 걸어 둔 일을 취소한다
 * @param {() => void} options.run 판을 다시 받아 본다. 끝나면 settle로 결과를 알려야 다음 차례가 걸린다
 */
export function createRetry({ delays = RETRY_DELAYS, tail = RETRY_TAIL, schedule, cancel, run }) {
  let attempt = 0; // 지금까지 걸어 본 횟수(delays를 다 쓴 뒤로는 세지 않는다)
  let timer = null;

  function stop() {
    if (timer === null) return;
    cancel(timer);
    timer = null;
  }

  return {
    /** 판을 받아 본 뒤에 부른다. confirmed: 이번에 네트워크에서 새로 받았는가. */
    settle(confirmed) {
      stop();
      if (confirmed) {
        attempt = 0;
        return;
      }
      const delay = attempt < delays.length ? delays[attempt] : tail;
      if (attempt < delays.length) attempt += 1;
      timer = schedule(() => {
        timer = null;
        run();
      }, delay);
    },

    /** 사용자가 앱으로 돌아왔거나 연결이 돌아왔다: 걸어 둔 일을 거두고 처음부터 다시 센다. */
    reset() {
      stop();
      attempt = 0;
    },
  };
}
