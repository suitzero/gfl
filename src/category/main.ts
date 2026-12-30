/**
 * Category theory you can play: each level is a small puzzle, and only after
 * solving it does the level say what the idea is called.
 */
import '../bench/style.css';
import './style.css';
import { mountDiagram } from './diagramUI';
import { DIAGRAM_LEVELS } from './levels';
import { mountCodesign, mountFunctor, mountGalois, mountKanPaint, mountKanTest } from './smallUI';
import { mountBuild, mountHack, mountPerturb } from './surrealUI';
import { L11_ROUNDS, L13_ROUNDS } from './games';

interface Level {
  /** What the puzzle looks like, before you know the name. */
  title: string;
  /** The idea's name, shown after solving. */
  concept: string;
  /** Exactly what ends the level, shown above the puzzle. */
  goal: string;
  mount: (root: HTMLElement, onSolved: () => void) => void;
  /** HTML shown after solving. */
  reveal: string;
}

const code = (s: string) => `<pre class="code">${s}</pre>`;

const LEVELS: Level[] = [
  {
    title: '상자 잇기', concept: '범주와 합성',
    goal: '<b>지금 그림</b>이 <b>목표 그림</b>과 같아지면 끝나. 판정은 두 그림의 색을 픽셀마다 비교해서, 다른 픽셀이 0.4% 이하면 같은 그림으로 쳐. 상자를 몇 개 쓰든, 어떤 순서든 그림만 같으면 돼.',
    mount: (r, d) => mountDiagram(r, DIAGRAM_LEVELS[0], d),
    reveal: `<p>방금 한 건 <b>화살표를 잇는 일</b>이야. 모양을 받아 모양을 내는 상자 하나하나가 화살표고, 상자를 줄줄이 놓으면 화살표 여러 개가 하나로 합쳐져. 이게 <b>합성</b>이고, f 다음 g를 g∘f라고 써.</p>
      <p><b>범주</b>는 이게 전부야. 대상(여기선 모양)이 있고, 대상 사이에 화살표가 있고, 한 화살표의 끝과 다른 화살표의 시작이 맞으면 이어 붙일 수 있다.</p>
      <p>GFL로 보면 상자를 잇는 건 코드를 한 겹 더 감싸는 거야. "컴파일된 GFL 코드"를 열어 보면 합성된 화살표가 그대로 중첩된 코드로 나와. 판정도 코드 글자가 아니라 그린 그림으로 해: 두 화살표는 같은 그림을 그리면 같은 화살표야. 이번 판은 상자 순서를 바꿔도 같은 그림이 나왔지? 다음 판은 아니야.</p>`,
  },
  {
    title: '순서 바꾸기', concept: '결합법칙과 항등',
    goal: '<b>지금 그림</b>이 <b>목표 그림</b>과 같아지면 끝나. 판정은 두 그림의 색을 픽셀마다 비교해서, 다른 픽셀이 0.4% 이하면 같은 그림으로 쳐. 상자를 몇 개 쓰든, 어떤 순서든 그림만 같으면 돼.',
    mount: (r, d) => mountDiagram(r, DIAGRAM_LEVELS[1], d),
    reveal: `<p><b>순서는 중요해.</b> 오른쪽으로 옮기고 나서 두 배로 키우면 옮긴 거리까지 두 배가 돼서, 키우고 옮긴 것과 다른 그림이 나와. 화살표 합성은 보통 순서를 바꿀 수 없어.</p>
      <p>그런데 <b>묶는 방법은 상관없어.</b> 상자 셋 f, g, h를 "(f 다음 g) 다음 h"로 보든 "f 다음 (g 다음 h)"로 보든 코드가 똑같이 중첩되니까 같은 화살표야. 이게 <b>결합법칙</b>이고, 그래서 그림에 괄호를 그릴 필요가 없어.</p>
      <p>"그대로" 상자는 아무것도 안 하는 <b>항등 화살표</b>야. 어디에 끼워도 그림이 안 바뀌어. 범주가 지켜야 할 규칙은 이 둘, 결합법칙과 항등이 전부야.</p>`,
  },
  {
    title: '나란히 놓기', concept: '모노이드 곱 ⊗',
    goal: '<b>지금 그림</b>이 <b>목표 그림</b>과 같아지면 끝나. 판정은 두 그림의 색을 픽셀마다 비교해서, 다른 픽셀이 0.4% 이하면 같은 그림으로 쳐. 상자를 몇 개 쓰든, 어떤 순서든 그림만 같으면 돼.',
    mount: (r, d) => mountDiagram(r, DIAGRAM_LEVELS[2], d),
    reveal: `<p>선 두 개를 나란히 놓은 게 <b>곱 A⊗B</b>야. 각 선 위의 상자는 서로 모르고 따로 돌아가니까, 위 선의 f와 아래 선의 g를 함께 f⊗g라고 써.</p>
      <p>위 선 상자를 먼저 그리든 아래 선 상자를 먼저 그리든, 같은 상자들이면 같은 그림이 나와. 이걸 식으로 쓰면 (f⊗g) 다음 (f′⊗g′) = (f 다음 f′)⊗(g 다음 g′)이고, <b>교환 법칙</b>이라고 불러. 그래서 끈 그림(string diagram)에서는 상자를 자기 선을 따라 앞뒤로 밀어도 뜻이 안 바뀌어.</p>
      <p>아무것도 안 실린 빈 선이 <b>단위 I</b>야. A⊗I는 그냥 A야. 합성에 더해 이런 ⊗가 있는 범주를 <b>모노이드 범주</b>라고 해.</p>`,
  },
  {
    title: '선 꼬기', concept: '대칭',
    goal: '<b>지금 그림</b>이 <b>목표 그림</b>과 같아지면 끝나. 판정은 두 그림의 색을 픽셀마다 비교해서, 다른 픽셀이 0.4% 이하면 같은 그림으로 쳐. 상자를 몇 개 쓰든, 어떤 순서든 그림만 같으면 돼. 선은 몇 번 꼬아도 돼.',
    mount: (r, d) => mountDiagram(r, DIAGRAM_LEVELS[3], d),
    reveal: `<p>두 선을 꼬는 교차가 <b>대칭 σ</b>야. 교차는 코드에 아무것도 더하지 않아. 비용 칸을 보면 상자는 세지만 교차는 공짜였지. 교차가 하는 일은 어느 선이 ①번인지 바꾸는 것뿐이라, "위 − 아래"처럼 순서를 따지는 상자 앞에서만 차이가 생겨.</p>
      <p><b>두 번 꼬면 안 꼰 것과 같아:</b> σ 다음 σ = 항등. 그리고 <b>상자는 교차를 그대로 통과해:</b> "파랗게"를 교차 앞 아래 선에 두든, 교차 뒤 위 선에 두든 같은 그림이야. 이 성질을 자연성이라고 해.</p>
      <p>이런 교차가 있는 모노이드 범주를 <b>대칭 모노이드 범주</b>라고 해. 이 게임의 비용처럼 "배선은 공짜, 비용은 상자에서"라고 정하면, 계산의 비용을 이 범주의 그림 위에서 셀 수 있어.</p>`,
  },
  {
    title: '되먹임', concept: '트레이스 (되먹임)',
    goal: '고리 안 상자와 바퀴 수를 정해서 <b>지금 그림</b>이 <b>목표 그림</b>과 같아지면 끝나. 판정은 두 그림의 색을 픽셀마다 비교해서, 다른 픽셀이 0.4% 이하면 같은 그림으로 쳐. 상자를 몇 개 쓰든, 어떤 순서든 그림만 같으면 돼.',
    mount: (r, d) => mountDiagram(r, DIAGRAM_LEVELS[4], d),
    reveal: `<p>출력의 일부를 다시 입력으로 돌려보내는 고리가 <b>트레이스(Tr)</b>, 되먹임이야. 고리를 n바퀴 도는 건 몸통 상자를 n번 이어 붙인 것과 같은 그림이 나와. "컴파일된 GFL 코드"가 바로 그 펼친 모양이야.</p>
      <p>몸통이 옮기기뿐이면 GFL에는 이걸 한 줄로 쓰는 노드가 이미 있어. 방금 만든 계단은 이것과 같은 그림이야:</p>
      ${code('(translate :offset [-1.2 -0.7 0]\n  (repeat :count 4 :axis [0.6 0.45 0] :spacing 0.75\n    (sphere :radius 0.3)))')}
      <p>고리 자체는 선이라 공짜지만, 한 바퀴 돌 때마다 몸통 상자가 다시 실행돼서 비용 칸의 "상자 실행"이 늘어. 결과를 다시 넣어 조금씩 다듬는 StreetVM의 REFINE 같은 루프도 이런 고리로 그릴 수 있어. 되먹임이 있는 대칭 모노이드 범주를 <b>traced 모노이드 범주</b>라고 해.</p>`,
  },
  {
    title: '지도로 옮기기', concept: '함수자',
    goal: '3D 상자 네 개 모두 오른쪽 끝 칸이 <b>같아</b>가 되면 끝나. 같아는 "3D에서 쓰고 지도로 본 그림"과 "지도에서 고른 상자를 쓴 그림"이 같다는 뜻이야.',
    mount: mountFunctor,
    reveal: `<p>방금 만든 번역이 <b>함수자</b>야. 3D 세계의 대상과 상자를 지도 세계로 옮기되, 아무렇게나가 아니라 <b>이어 붙인 걸 옮긴 것 = 옮긴 걸 이어 붙인 것</b>이 되게 옮겨야 해. 식으로는 F(g∘f) = F(g)∘F(f), 그리고 F(항등) = 항등. 표의 각 줄이 확인한 네모가 바로 이 식이야.</p>
      <p>"위로"는 지도에서 "그대로"로 가야 했지. 함수자는 정보를 버려도 돼. 지켜야 하는 건 이어 붙이는 구조뿐이야. 그리고 상자 하나하나만 맞으면 이어 붙인 건 저절로 맞아서, 생성하는 상자만 확인하면 충분해.</p>
      <p>GFL→GLSL 컴파일러도 이런 눈으로 볼 수 있어. 감싼 GFL 코드를 컴파일한 결과가 컴파일한 조각을 감싼 것과 같다면, 컴파일러는 GFL 범주에서 GLSL 범주로 가는 함수자처럼 움직이는 거야.</p>`,
  },
  {
    title: '블록으로 재기', concept: '갈루아 연결',
    goal: '막대 세 개 모두에서 파란 줄은 <b>막대를 끝까지 덮는 가장 적은 개수</b>, 초록 줄은 <b>막대 밖으로 안 나가는 가장 많은 개수</b>로 맞추면 끝나. 블록이 막대 끝에 딱 맞으면 덮은 걸로 쳐.',
    mount: mountGalois,
    reveal: `<p>블록 수로 길이를 재는 데 정답이 둘 있었어. 다 덮는 가장 적은 수(올림)와 안에 들어가는 가장 많은 수(내림). 둘 다 만드는 방법이 아니라 <b>부등식 하나</b>로 정해져:</p>
      ${code('덮는 수(x) ≤ n   ⇔   x ≤ n블록 길이\nn ≤ 들어가는 수(x)   ⇔   n블록 길이 ≤ x')}
      <p>두 순서(정수 블록 수와 실수 길이) 사이를 오가면서 "≤"를 서로 옮겨 주는 이런 한 쌍을 <b>갈루아 연결</b>이라고 해. 순서 위에서의 <b>수반</b>이야. 올림은 "블록 수를 길이로 보는 함수"의 왼쪽 수반, 내림은 오른쪽 수반이야.</p>
      <p>"가장 좋은 근사"를 계산법이 아니라 "정답이라면 다 만족하는 성질"로 정의한 것이 핵심이야. 마지막 판처럼 블록이 딱 맞아떨어지면 둘이 같아져. 근사가 필요 없는 곳이지. 이 "위에서 가장 좋은 것과 아래에서 가장 좋은 것"이 마지막 칸 확장에서 다시 나와.</p>`,
  },
  {
    title: '표 이어 붙이기', concept: 'profunctor와 공동 설계',
    goal: '오른쪽 표 9칸을 다 맞게 채우면 끝나. 칸이 ○가 되는 건 그 파도를 탈 수 있고 그 예산으로 살 수 있는 보드가 <b>하나라도</b> 있을 때야. 없으면 ✕야.',
    mount: mountCodesign,
    reveal: `<p>표 두 개를 이어서 세 번째 표를 채웠어. "이 파도를 이 예산으로"가 되려면 둘 다 되는 보드가 <b>하나라도 있으면</b> 돼:</p>
      ${code('(Φ;Ψ)(파도, 예산) = 어떤 보드 b가 있어서 Φ(파도, b) 그리고 Ψ(b, 예산)')}
      <p>이런 "된다/안 된다" 표를 <b>실행 가능성 관계</b>, 범주론 말로는 Bool 값을 갖는 <b>profunctor</b>라고 해. 이어 붙이는 건 행렬 곱인데, 곱하기 대신 "그리고", 더하기 대신 "또는"을 쓴 거야. 예산에는 순서가 있어서 30만 원으로 되면 60만 원으로도 돼. 표가 계단 모양인 이유야.</p>
      <p>Seven Sketches 4장의 <b>공동 설계(co-design)</b>는 이런 설계 문제들을 1단계와 똑같은 끈 그림으로 직렬(합성)과 병렬(⊗)로 잇는 거야. 상자가 함수에서 관계로 바뀌었을 뿐 그림의 규칙은 같아.</p>`,
  },
  {
    title: '확실한 칸 칠하기', concept: '칸 확장',
    goal: '<b>확실한 칸</b>만 성공·실패로 칠하고 나머지는 비운 채 확인을 눌러, 모든 칸이 맞으면 끝나. 확실한 칸은 점 찍힌 네 결과와 "연습을 더 하거나 보드가 크면 결과가 나빠지지 않는다"는 규칙만으로 결과가 하나로 정해지는 칸이야. 예를 들어 어떤 칸에서 성공했다면 그 칸보다 오른쪽이면서 위쪽인 칸은 다 성공이야.',
    mount: mountKanPaint,
    reveal: `<p>관찰한 몇 칸에서 판 전체로 결과를 넓히는 일, 그게 <b>칸 확장</b>이야. 관찰한 칸들의 작은 판을 K로 전체 판에 넣고, 관찰 결과 F를 K를 따라 넓히는 거지. 정직하게 넓히는 방법은 딱 둘이야.</p>
      <ul class="plain">
        <li><b>왼쪽 칸 확장 Lan:</b> 이 칸보다 어렵거나 같은 곳에서 성공을 봤으면 성공, 아니면 실패. 관찰이 강요할 때만 성공이라고 하는 가장 짠 추정. Lan(b) = max{ F(a) : a ≤ b }.</li>
        <li><b>오른쪽 칸 확장 Ran:</b> 이 칸보다 쉽거나 같은 곳에서 실패를 봤으면 실패, 아니면 성공. 관찰이 강요할 때만 실패라고 하는 가장 후한 추정. Ran(b) = min{ F(a) : a ≥ b }.</li>
      </ul>
      <p>관찰과 어긋나지 않는 추정 G는 무엇이든 Lan ≤ G ≤ Ran 사이에 끼어. 네가 칠한 확실한 칸은 정확히 <b>Lan과 Ran이 같은 칸</b>이야.</p>
      <p>Lan은 "관찰을 연장하는 것 중 가장 작은 것"이라는 보편 성질 하나로 정의돼. 7단계 갈루아 연결과 같은 모양이야. 실제로 정수만 관찰해서 실수로 넓히면 Lan은 내림, Ran은 올림이 돼.</p>`,
  },
  {
    title: '다음 시험 고르기', concept: '칸 확장으로 실험 계획하기',
    goal: '시험을 14번 이하로 써서 <b>모르는 칸(빗금 칸)이 0개</b>가 되면 끝나. 시험은 빗금 칸만 할 수 있어. 14번을 다 쓰고도 빗금 칸이 남으면 그 판은 실패고, 새 판으로 다시 해.',
    mount: mountKanTest,
    reveal: `<p>Lan과 Ran이 다른 칸이 아직 모르는 곳이고, 시험은 거기서만 의미가 있어. 확실한 칸을 시험하면 한 번을 버리는 거야. 좋은 수는 모르는 띠 한가운데를 찔러서, 결과가 어느 쪽이든 띠가 크게 줄어드는 칸이고, "한 수 보기"가 고르는 칸이 그거야.</p>
      <p>그래서 규칙 역설계는 이렇게 돌 수 있어: 관찰한다 → 두 칸 확장을 만든다 → 둘이 갈리는 곳을 시험한다 → 반복한다. 두 추정이 만나면 규칙을 다 찾은 거야.</p>
      <p>맥레인은 『Categories for the Working Mathematician』에서 "모든 개념은 칸 확장"이라고 썼어. 극한, 수반, 그리고 방금 같은 "가장 좋은 연장"이 다 이 하나의 틀로 쓰인다는 뜻이야. 갈루아 연결에서 본 위·아래 근사가 함수자 세계로 커진 게 칸 확장이야.</p>`,
  },
  {
    title: '파랑 빨강 가지치기', concept: '콘웨이의 게임과 수',
    goal: '판마다 빨간 줄기 하나를 골라 화면에 <b>먼저 두는 쪽이 져. 공평한 판이야!</b>가 나오면 다음 판으로 가고, 3판이면 끝나. 공평한 판은 네가 먼저 두든 컴퓨터가 먼저 두든, 둘 다 가장 잘 둘 때 <b>먼저 둔 쪽이 지는</b> 판이야. 대국 규칙: 파랑(너)과 빨강(컴퓨터)이 번갈아 자기 색 줄기를 하나 자르고, 자른 곳 위는 같이 떨어지고, 자기 차례에 자를 줄기가 없는 쪽이 져. 컴퓨터는 이길 수 있으면 반드시 이기는 수를 둬.',
    mount: (r, d) => mountHack(r, L11_ROUNDS, '왼쪽 파란 줄기들은 정해져 있어. 오른쪽에 빨간 줄기 하나를 골라 놓아서, <b>먼저 두는 쪽이 지는</b> 공평한 판을 만들어. 판마다 직접 컴퓨터랑 둬 봐도 돼.', d),
    reveal: `<p>방금 판들은 콘웨이가 수를 새로 정의할 때 쓴 놀이, <b>파랑-빨강 해컨부시</b>야. 판마다 값이 있어. 대략 "파랑이 남겨 둔 여유 수"야. 파란 두 칸은 2, 빨간 두 칸은 −2라서 합치면 0이고, <b>값이 0인 판은 먼저 두는 쪽이 져.</b> 값이 양수면 누가 먼저 두든 파랑이, 음수면 빨강이 이겨.</p>
      <p>2판의 "파랑 위에 빨강"은 값이 1/2이야. 반 수짜리 우위라서, "빨강 위에 파랑"(−1/2)이 딱 맞섰지. 판을 나란히 놓는 게 게임의 <b>덧셈</b>이고(3단계의 ⊗처럼 따로 노는 판을 붙이는 거야), 색을 뒤집은 거울 판이 <b>음수</b>야.</p>
      <p>콘웨이는 모든 게임을 <b>{ 파랑이 갈 수 있는 판들 | 빨강이 갈 수 있는 판들 }</b>로 써. "파랑 위에 빨강"은 파랑이 자르면 빈 판(0), 빨강이 자르면 파랑 한 칸(1)이 남으니까 {0 | 1}이고, 그게 1/2이야. 이런 게임 중 특별히 얌전한 것들을 그는 수라고 불렀어. 그게 <b>서리얼 수</b>야.</p>`,
  },
  {
    title: '줄기로 숫자 만들기', concept: '서리얼 수 {L | R}과 생일',
    goal: '줄기의 값(주황 공)이 목표(초록 막대)와 <b>정확히</b> 같아지면 다음 숫자로 가고, 세 숫자면 끝나. 값을 만드는 줄기는 숫자마다 딱 하나라서, 틀리게 쌓았으면 맨 위 빼기로 되돌려.',
    mount: mountBuild,
    reveal: `<p>줄기 한 칸이 수를 하나 정해. 파랑은 오른쪽, 빨강은 왼쪽인데, 처음 같은 색이 이어지는 동안은 1씩 가고, 색이 한 번 바뀐 뒤로는 갈 때마다 걸음이 반으로 줄어. 그래서 줄기는 <b>숫자 나무를 타고 내려가는 길</b>이고, 칸 수가 그 수가 태어난 날, <b>생일</b>이야. 0은 0일째, 1과 −1은 1일째, 1/2은 2일째, 3/4는 3일째에 태어나.</p>
      <p>파란 눈금 L과 빨간 눈금 R이 콘웨이의 <b>{L | R}</b>이야. 지금 값은 L보다 크고 R보다 작은 수 중 <b>가장 단순한</b>, 곧 가장 일찍 태어난 수야. 3/4 = {1/2 | 1}, 11/16 = {5/8 | 3/4}.</p>
      <p>7단계의 올림·내림, 9단계의 Lan·Ran처럼 "아래에서 가장 좋은 것"과 "위에서 가장 좋은 것" 사이를 좁혀 가는 거야. 한 칸 쌓을 때마다 구간이 반으로 줄고, 어느 칸에서 멈춰도 그때까지의 값이 쓸 만한 근사야. GFL의 서리얼 좌표 실험(docs/surreal-coordinates.md)이 좌표를 바로 이 길로 쓰고, 이 단계도 그 코드를 그대로 써서 값을 계산해.</p>`,
  },
  {
    title: '아주 작은 차이', concept: '무한소 ε',
    goal: '빨간 줄기 하나를 골라 <b>먼저 두는 쪽이 져. 공평한 판이야!</b>가 나오면 끝나. 대국 규칙과 공평한 판의 뜻은 11단계와 같아.',
    mount: (r, d) => mountHack(r, L13_ROUNDS, '파란 줄기 한 칸 위에 빨간 줄기가 9칸이나 얹혀 있어. 빨강이 훨씬 많아 보이지? 컴퓨터랑 한 판 둬 보면 놀랄 거야. 오른쪽에 빨간 줄기 하나를 골라 <b>먼저 두는 쪽이 지는</b> 판을 만들어.', d),
    reveal: `<p>파란 한 칸 위에 빨강 9칸이 얹힌 탑의 값은 <b>1/2⁹ = 1/512</b>이야. 빨강이 9칸이나 되는데도 양수라서, 이 탑만 있으면 누가 먼저 두든 파랑이 이겨. 맞서려면 정확히 거울 탑(−1/512)이 필요했지. 파랑이 8칸인 줄기(−1/256)는 너무 세고, 10칸인 줄기(−1/1024)는 모자라.</p>
      <p>빨강을 더 얹을수록 값은 1/1024, 1/2048…로 줄지만 0은 절대 안 돼. 빨강을 <b>끝없이</b> 얹으면 그 값이 <b>ε = {0 | 1, 1/2, 1/4, …}</b>야. 0보다 크지만 어떤 양의 실수보다도 작은 수, <b>무한소</b>지. 서리얼 수에는 ε, ε² 같은 무한소와 ω = {0, 1, 2, … | } 같은 무한대도 다 들어 있고, ε·ω = 1이야.</p>
      <p>"아주 작지만 승패를 가르는 우위"를 근사나 극한이 아니라 진짜 수 하나로 다룰 수 있다는 게 핵심이야. 다음 단계의 섭동법이 이 ε를 그렇게 써.</p>`,
  },
  {
    title: '조금씩 고쳐 풀기', concept: '섭동 급수',
    goal: 'a, b, c를 모두 맞추면 끝나. 맞았다는 건 x = 1 + aε + bε² + cε³를 넣었을 때 양변의 ε, ε², ε³ 계수가 모두 같아져서, 남은 오차가 ε⁴부터 시작한다는 뜻이야. 아래 <b>차수별로 맞추기</b> 표가 어느 차수가 아직 다른지 보여 줘.',
    mount: mountPerturb,
    reveal: `<p>방금 한 게 <b>섭동법</b>이야. 풀기 어려운 식에서 작은 수 ε를 떼어 두고, 해를 <b>1 + ε + 2ε² + 5ε³ + …</b>처럼 ε의 거듭제곱으로 한 차수씩 맞춰 가는 거야. "남은 오차의 맨 앞 항"이 매번 다음에 고칠 계수를 알려 줬지. 그래프가 가파라진 건 오차가 ε², ε³, ε⁴처럼 점점 빨리 준다는 뜻이야. 계수 1, 1, 2, 5, 14, …는 카탈랑 수야.</p>
      <p>식을 한 번 다시 대입하는 <b>x ← 1 + ε·x²</b>가 한 단계 다듬기(REFINE)야. 1에서 시작해 한 번 대입할 때마다 맞는 차수가 하나씩 늘어. 언제 멈춰도 그때까지의 답이 쓸 만하고, 아래(1)와 위(2) 두 곳에서 시작하면 진짜 해를 양쪽에서 조이는 구간까지 같이 얻어. StreetVM의 anytime 계산과 REFINE이 노리는 모양이 바로 이거야.</p>
      <p>ε를 13단계의 무한소로 보면 ε²는 ε에 비해 무한히 작아서, 차수별로 맞추는 게 근사가 아니라 정확한 계산이 돼. 서리얼 수가 섭동론의 "충분히 작은 ε"를 진짜 수로 만들어 주는 셈이야.</p>`,
  },
];

const KEY = 'gfl-category-solved';
const solved = new Set<number>(JSON.parse(localStorage.getItem(KEY) ?? '[]'));
const save = () => localStorage.setItem(KEY, JSON.stringify([...solved]));

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <header class="top">
    <div class="brand"><strong>GFL</strong> 범주 놀이터</div>
    <span class="dim">먼저 놀고, 이름은 나중에</span>
    <nav><a href="./playground.html">Playground</a><a href="./daily.html">Daily</a><a href="https://github.com/suitzero/gfl/blob/main/docs/category-game.md">설명</a></nav>
  </header>
  <main>
    <div class="levels" id="levels"></div>
    <h1 id="ltitle"></h1>
    <p class="goal" id="lgoal"></p>
    <div id="stage"></div>
    <section id="reveal" class="reveal" hidden></section>
  </main>`;

let current = 0;
const levelsEl = app.querySelector('#levels')!;
const stage = app.querySelector<HTMLElement>('#stage')!;
const reveal = app.querySelector<HTMLElement>('#reveal')!;

function drawNav(): void {
  levelsEl.innerHTML = LEVELS.map((l, i) => `<button data-level="${i}" class="${i === current ? 'on' : ''} ${solved.has(i) ? 'done' : ''}">${i + 1}. ${solved.has(i) ? l.concept : l.title}</button>`).join('');
}

function showReveal(i: number): void {
  const l = LEVELS[i];
  reveal.hidden = false;
  reveal.innerHTML = `<div class="tag">이름을 붙이면</div><h2>${l.concept}</h2>${l.reveal}
    ${i < LEVELS.length - 1 ? `<p><button data-level="${i + 1}" class="next">다음 단계: ${LEVELS[i + 1].title}</button></p>` : '<p class="ok">마지막 단계까지 왔어. 위의 단계 버튼에 이제 개념 이름이 붙어 있어.</p>'}`;
}

function open(i: number): void {
  current = i;
  drawNav();
  app.querySelector('#ltitle')!.textContent = `${i + 1}단계: ${LEVELS[i].title}`;
  app.querySelector('#lgoal')!.innerHTML = `<b>끝나는 조건</b> ${LEVELS[i].goal}`;
  reveal.hidden = true;
  stage.innerHTML = '';
  LEVELS[i].mount(stage, () => {
    solved.add(i);
    save();
    drawNav();
    showReveal(i);
  });
  if (solved.has(i)) showReveal(i);
  history.replaceState(null, '', `#${i + 1}`);
}

app.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('[data-level]');
  if (b && (b.closest('#levels') || b.closest('#reveal'))) {
    open(Number(b.getAttribute('data-level')));
    if (b.closest('#reveal')) window.scrollTo({ top: 0, behavior: 'smooth' });
  }
});

const start = Number(location.hash.slice(1)) - 1;
open(start >= 0 && start < LEVELS.length ? start : Math.min(solved.size, LEVELS.length - 1));
