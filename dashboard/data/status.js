// 손으로 고치는 연구 현황 데이터. 새 결과가 나오면 이 파일의 숫자와 상태만 바꾸면 페이지가 따라 바뀜.
// status 값: done(완료), doing(진행 중), next(예정), decide(판단 필요)
window.STATUS = {
  meta: {
    title: 'Real Drive to Closed-Loop Scene',
    subtitle: '실제 주행 기록 20초를 몇 초 만에 3D 맵으로 만들고, 그 맵에서 주행 모델을 폐루프로 시험하기 위한 연구 기록',
    author: '정만교',
    affiliation: 'DIGLAB',
    updated: '2026-12-01',
    stage: 'STORM 맵과 보정 모델 비교'
  },

  // 티저 영상 위에 겹쳐 보이는 설명 (영상 파일에는 글씨 없음). t = 시작 시각(s)
  teaser: [
    { t: 0.0, label: 'Drive', note: '샌프란시스코 도심, 맑음' },
    { t: 3.0, label: 'Drive', note: '맵 전환: 상가 교차로, 맑음' },
    { t: 4.0, label: 'Drive', note: '하늘 전환: 맑음에서 노을로' },
    { t: 7.0, label: 'Drive', note: '맵과 날씨 전환: 가로수 길, 흐림' },
    { t: 9.1, label: 'Reality View', note: '차 위 7 m로 올라가 내려다봄' },
    { t: 11.4, label: 'Reality View', note: '맵 전환: 샌프란시스코 도심, 시점 회전' }
  ],

  stats: [
    { value: '23.21', unit: 'dB', label: 'STORM 평가 PSNR', note: 'Waymo 가중치 18.83에서 시작' },
    { value: '20.1', unit: 's', label: '20초 주행 하나를 맵으로', note: 'RTX 4090 실측' },
    { value: '456', unit: 'clip', label: '알파마요 학습 데이터', note: '날씨 검수 후 사용' },
    { value: '+1.81', unit: 'dB', label: 'ArtiFixer, 입력에 없던 방향', note: '처음 보는 장면 6개 평균' }
  ],

  // Pipeline 그림. loop: true 인 단계는 폐루프로 다시 렌더 단계로 돌아감
  pipeline: [
    { id: 'log', name: '실제 주행 기록', sub: '카메라 5대, 20초', metric: '알파마요 clip', status: 'done',
      detail: 'NVIDIA PhysicalAI-AV(알파마요) 20초 clip. 카메라 5대 사진, LiDAR, 동적 객체 3D box가 함께 있음.' },
    { id: 'storm', name: 'STORM', sub: '2초 구간, feed-forward', metric: '구간당 74 ms', status: 'done',
      detail: '2초 구간 사진 20장을 한 번 통과시켜 화소마다 Gaussian과 속도를 냄. 알파마요 456 clip으로 fine-tune해 평가 PSNR 18.83에서 23.21로 올림.' },
    { id: 'merge', name: '맵', sub: '구간 합치기', metric: '장면당 20.1 s', status: 'doing',
      detail: '0.5초마다 시작하는 2초 구간들을 한 좌표계로 합쳐 맵 파일로 저장. 가까운 물체가 두 겹으로 보이는 문제와 움직이는 차 처리가 남음.' },
    { id: 'render', name: '렌더', sub: '원하는 카메라 위치', metric: '장당 4.7 ms', status: 'done',
      detail: '맵을 차 카메라 위치나 추종 시점 등 어느 시점에서든 렌더함. 입력에 없던 시점일수록 번짐이 커짐.' },
    { id: 'fix', name: '보정', sub: 'Difix3D+ 또는 ArtiFixer', metric: '장당 139 ms 또는 평균 112 ms', status: 'doing',
      detail: 'Difix3D+는 한 장씩 고쳐 폐루프에 바로 쓸 수 있음. ArtiFixer는 영상 덩어리 단위라 맵을 미리 고쳐 두는 용도로 시험할 예정.' },
    { id: 'alpamayo', name: 'Alpamayo', sub: '주행 판단', metric: '궤적과 추론 문장', status: 'doing', loop: true,
      detail: '보정된 화면을 보고 궤적을 냄. 그 궤적으로 Genesis 차량이 움직이고, 새 카메라 위치에서 다시 렌더함. 이전 맵으로 폐루프를 한 번 돌려 봄.' }
  ],

  roadmap: [
    {
      track: '장면별 3DGS 맵',
      nodes: [
        { id: 'v4', name: '058 장면별 학습 (v4)', status: 'done', date: '11/27',
          detail: '장면마다 45,000회 최적화한 3DGS. 학습 중 Difix3D로 경로 밖 시점을 24회 고쳐 다시 학습에 넣음.',
          metric: 'PSNR 22.55, 학습 1.76 h' },
        { id: 'init', name: 'STORM 출력을 시작점으로', status: 'done', date: '11/27',
          detail: 'v4와 같은 학습에서 시작점만 STORM 출력으로 바꿈. 버스 같은 큰 물체를 더 일찍 잡음.',
          metric: 'PSNR 22.30, 학습 1.25 h' }
      ]
    },
    {
      track: 'Feed-forward 맵 (STORM)',
      nodes: [
        { id: 'waymo', name: 'Waymo 가중치 시험', status: 'done', date: '11/27',
          detail: '공개 가중치를 알파마요에 그대로 넣음. 정면 위주라 측면과 뒤쪽이 번지고 거리가 1.6배에서 2.1배 멀게 나옴.',
          metric: '평가 PSNR 18.83' },
        { id: 'ft', name: '카메라 5대 fine-tune', status: 'done', date: '11/28부터 11/30',
          detail: '알파마요 clip 50개, 229개, 456개로 세 번 학습. 세 번 모두 Waymo 가중치에서 새로 시작한 전체 fine-tune.',
          metric: '평가 PSNR 22.01, 23.01, 23.21' },
        { id: 'map', name: '구간 합치기로 맵 저장', status: 'done', date: '11/30',
          detail: '0.5초마다 시작하는 2초 구간들의 Gaussian을 한 좌표계로 옮겨 하나의 맵 파일로 저장.',
          metric: '맵 PSNR 20.31, 20.1 s' },
        { id: 'dyn', name: '움직이는 차 처리', status: 'doing', date: '진행 중',
          detail: '입력 마스크로 움직이는 차를 재학습 없이 뺄 수 있음을 확인. 차가 가렸던 바닥을 채우는 일이 남음.',
          metric: '' },
        { id: 'latent', name: 'Alpamayo latent 추가 여부', status: 'decide', date: '판단 필요',
          detail: 'Alpamayo 2 Edge의 latent(약 3,236 토큰, 2048차원)를 STORM 학습에 넣을지, 넣는다면 어느 방향인지 결정해야 함.',
          metric: '' }
      ]
    },
    {
      track: '보정 모델',
      nodes: [
        { id: 'difix', name: 'Difix3D+ 후처리', status: 'done', date: '12/01',
          detail: '렌더를 한 장씩 고침. 참조 사진 1장. 기록 경로에서 효과가 있음.',
          metric: '+0.44 dB, 장당 139 ms' },
        { id: 'artifixer', name: 'ArtiFixer 후처리', status: 'doing', date: '12/01',
          detail: '렌더 영상을 약 28프레임 덩어리로 고침. 입력에 없던 방향에서 효과가 큼. 채운 내용이 실제와 다를 수 있음.',
          metric: '+1.81 dB, 평균 112 ms, 첫 프레임 약 3 s' },
        { id: 'pseudo', name: 'ArtiFixer로 맵 다시 학습', status: 'next', date: '예정',
          detail: '경로 밖 가상 경로의 렌더를 ArtiFixer로 고쳐 맵 학습에 넣음. 폐루프에서는 렌더만 하면 되어 지연 문제가 없음.',
          metric: '' }
      ]
    },
    {
      track: 'Semantic layer (주변 객체 정보)',
      nodes: [
        { id: 'sem_yolo', name: 'YOLO + ByteTrack 추적 (기준선)', status: 'done', date: '12/08',
          detail: '프레임마다 YOLO가 차와 사람 상자를 찾고, ByteTrack이 앞 프레임과 많이 겹치는 상자끼리 같은 번호로 잇는 기존 방식. 거리는 상자 안 LiDAR 점으로 붙임. 새 방식이 얼마나 나은지 재는 기준.',
          metric: '장점: 학습 없이 바로 쓰고, 잘 찾고, LiDAR 덕에 위치가 정확함. 단점: 화면 위 상자 겹침으로만 이어서, 잠깐 가려졌다 나오면 새 번호가 붙어 같은 객체를 놓침.' },
        { id: 'sem_trk', name: 'Alpamayo 인코더 + 기억하는 추적', status: 'doing', date: '12/09',
          detail: 'Alpamayo 비전 인코더 위에 객체마다 기억(시간 간격과 이동 거리 간격으로 저장)을 둔 track query head를 붙이고, 미래 프레임으로 만든 라벨로 학습함. Tesla video module의 시간·공간 기억을 객체 단위로 옮긴 것. 객체마다 token이 나와 ArtiFixer에 바로 넘길 수 있는 형태.',
          metric: '장점: 가려졌다 나와도 같은 번호로 다시 잡는 힘이 기준선보다 좋고, 카메라만으로 실시간 동작함. 단점: 사람 많은 장면에서 덜 찾고, 카메라로 추정한 거리라 위치가 LiDAR보다 부정확함.' },
        { id: 'sem_bevrule', name: 'YOLO + LiDAR + BEV 추적 (규칙)', status: 'next', date: '예정',
          detail: 'YOLO 상자에 LiDAR 거리를 붙여 위에서 본 지도(BEV)에 놓고, 지도 위에서 위치와 속도를 예측하며 잇는 방식. 학습 없이 BEV의 이득만 확인하는 비교 기준이고, ADI LiDAR 구간에서 자동 라벨을 만드는 도구로도 씀.',
          metric: '장점: 학습이 없어 바로 시험할 수 있고, 지도 위에서는 앞뒤 차가 겹치지 않아 가림에 강할 것으로 예상됨. 단점: LiDAR 없는 구간에서는 못 쓰고, 기억이 위치와 속도뿐이라 생김새로 다시 찾는 힘이 약함.' },
        { id: 'sem_bevlearn', name: '카메라 5대 BEV + 시간·공간 기억 학습', status: 'next', date: '예정',
          detail: '카메라 5대를 BEV 하나로 합치고, 그 위에 시간·공간 기억(spatial RNN)과 객체 query를 두어 데이터로 학습함. LiDAR는 선생과 선택 입력으로 쓰고 학습 중 무작위로 빼서 LiDAR 없이도 돌게 함. Tesla 방식에 LiDAR 실측을 더한 형태.',
          metric: '장점: 주변 360도를 한 번에 추적하고, 한 카메라에서 가려진 객체를 다른 카메라로 이어 볼 수 있음. 단점: 학습 비용이 카메라 수만큼 늘고, 카메라 calib이 없는 ADI에는 바로 쓸 수 없음.' },
        { id: 'sem_condmap', name: 'semantic 조건 map → ArtiFixer adapter', status: 'next', date: '예정',
          detail: '사람과 차량의 자리, 속도, 골격을 화면 크기의 조건 그림으로 만들어 ArtiFixer에 넣는 adapter. 움직이는 객체를 상자 자리에 올바른 자세로 그리게 하는 것이 목적 (12/08 계획, 미승인).',
          metric: '장점: 화면 위치가 정확히 맞고 기존 adapter 구조를 그대로 씀. 단점: 객체 번호(시간 연결)를 직접 담지 못해, 가려졌다 나온 객체의 겉모습이 같게 유지되는지는 따로 챙겨야 함.' },
        { id: 'sem_xattn', name: '객체 token → ArtiFixer cross-attention', status: 'next', date: '예정',
          detail: '추적기가 내는 객체별 token(번호, 3D 상자, 생김새)을 ArtiFixer가 cross-attention으로 읽게 함. 같은 번호의 객체는 가려졌다 나와도 같은 겉모습으로 그리게 하는 것이 목적. 이 줄의 최종 출구.',
          metric: '장점: 생성 모델이 누가 누구인지 알고 그리며, 추적기가 좋아지면 생성 품질도 바로 좋아짐. 단점: 추적기의 놓침과 번호 바뀜이 그대로 생성 오류가 되고, ArtiFixer를 다시 학습해야 함.' },
        { id: 'sem_lidar', name: 'LiDAR 입력 여부와 ADI calib', status: 'decide', date: '판단 필요',
          detail: 'LiDAR를 실행 중 입력으로도 쓸지 학습 선생으로만 쓸지, 그리고 ADI 카메라 calib을 어떻게 구할지 정해야 함.',
          metric: 'LiDAR를 입력으로 쓰면 위치가 정확해지지만 LiDAR 없는 구간과 품질 차이가 생김. 선생으로만 쓰면 어디서나 같은 품질이지만 위치 정확도는 카메라 수준에 머묾.' }
      ]
    },
    {
      track: '폐루프 시험',
      nodes: [
        { id: 'loop', name: 'Genesis 차량과 Alpamayo 주행', status: 'done', date: '11/27',
          detail: '3DGS 맵을 차 카메라 위치에서 렌더해 Alpamayo에 넣고, 그 궤적으로 차를 움직이는 폐루프를 이전 맵으로 시험함.',
          metric: '렌더 프레임당 20.6 ms' },
        { id: 'consist', name: '화면과 실제 차량 위치 일관성 검사', status: 'next', date: '예정',
          detail: '알파마요 obstacle GT(3D box, track ID)를 렌더 시점에 투영해, 보정 결과에서 차가 새로 생기거나 사라지는지 셈.',
          metric: '' },
        { id: 'chunk', name: 'ArtiFixer 덩어리 단위 폐루프', status: 'next', date: '예정',
          detail: '덩어리 4, 8, 28프레임에서 같은 장면을 주행해 판단 간격과 화면 품질을 비교함.',
          metric: '' }
      ]
    }
  ],

  now: {
    doing: [
      '움직이는 차가 가렸던 바닥 채우기',
      'ArtiFixer와 Difix3D+를 경로 밖 시점에서 비교',
      'Semantic layer: 기억하는 추적의 사람 많은 장면 개선과 BEV 추적 비교 준비'
    ],
    open: [
      'clip 229개에서 456개로 늘린 이득이 평가 +0.20 dB로 작음. 데이터를 더 넣어도 이득이 클지 미확인',
      '구간 합치기에서 가까운 주차 차와 건물이 두 겹으로 보임',
      'top view에서 길가 물체가 도로 바깥쪽으로 퍼지고 나무가 하얗게 뜸',
      'ArtiFixer가 채운 내용이 실제와 다를 수 있음. 프레임 사이 깜빡임은 정량으로 안 잼',
      '기억하는 추적은 가림에는 강하지만 사람 많은 장면과 거리 정확도에서 기준선보다 약함'
    ],
    decide: [
      'Alpamayo latent를 STORM 학습에 추가할지',
      'Semantic layer에서 LiDAR를 실행 중 입력으로도 쓸지, ADI 카메라 calib을 어떻게 구할지'
    ]
  },

  evalStages: [
    { name: 'Waymo 가중치', psnr: 18.83, clips: '없음', iter: '없음', time: '없음' },
    { name: 'ft50', psnr: 22.01, clips: '50', iter: '20,000', time: '약 20 h' },
    { name: 'ft229', psnr: 23.01, clips: '229', iter: '5,500', time: '약 5.5 h' },
    { name: 'ft456', psnr: 23.21, clips: '456', iter: '8,500', time: '9.4 h' }
  ],

  unseenMethods: ['Waymo 가중치', 'ft50', 'ft229', 'ft229 + Difix3D+'],
  unseen: [
    { scene: '시내 거리, 흐림 (정면)', v: [17.00, 19.69, 21.21, 21.51] },
    { scene: '시내 거리, 흐림 (왼쪽)', v: [15.96, 16.08, 18.52, 18.01] },
    { scene: '나무 많은 주택가, 역광 (정면)', v: [14.70, 17.48, 17.44, 18.04] },
    { scene: '나무 많은 주택가, 역광 (왼쪽)', v: [14.40, 15.11, 16.33, 16.76] },
    { scene: '주택가 058 (정면)', v: [15.10, null, 19.27, 19.78] },
    { scene: '상가 거리, 맑음 (정면)', v: [13.40, null, 16.31, 16.89] },
    { scene: 'ADI 골목, 다른 데이터셋 (정면)', v: [14.81, 16.69, 17.13, 17.18] }
  ],

  timing: [
    { step: 'STORM 한 번 통과', unit: '2초 구간당', value: '74 ms', note: '사진 20장' },
    { step: '구간 합치기와 렌더', unit: '화면 한 장당', value: '4.7 ms', note: '' },
    { step: '20초 주행 전체를 맵으로', unit: '장면당', value: '20.1 s', note: '' },
    { step: 'Difix3D+', unit: '화면 한 장당', value: '139 ms', note: '첫 프레임도 139 ms, GPU 메모리 3.8 GB' },
    { step: 'ArtiFixer 1.3B', unit: '화면 한 장당 평균', value: '112 ms', note: '첫 프레임 약 3 s, GPU 메모리 10 GB' }
  ],

  glossary: [
    ['폐루프 (closed loop)', '모델의 판단이 다음 입력 화면을 바꾸는 시험 방식. 기록 영상을 다시 재생하는 open loop와 다름'],
    ['STORM', '2초 구간 사진 20장(4개 시각, 카메라 5대)을 한 번 통과시켜 화소마다 Gaussian과 속도를 내는 feed-forward 모델 (ICLR 2025)'],
    ['feed-forward', '장면마다 최적화하지 않고, 미리 학습한 신경망을 한 번 통과시켜 결과를 얻는 방식'],
    ['ft50, ft229, ft456', '알파마요 clip 50개, 229개, 456개로 한 STORM fine-tune'],
    ['평가 PSNR', '평가 clip 6개, 카메라 5대에서 렌즈 안, 자기 차 아님, 하늘 아님 화소만 채점한 PSNR'],
    ['주행 PSNR', '학습 안 한 장면을 기록 경로에서 렌더해 실제 사진과 비교한 PSNR (하늘과 자기 차 제외)'],
    ['Difix3D+', '렌더를 1 step 이미지 diffusion으로 한 장씩 고치는 후처리'],
    ['ArtiFixer', 'Wan 2.1 기반 영상 diffusion. 렌더 영상을 덩어리 단위로 고치고, 빈 곳은 새로 생성함'],
    ['Alpamayo', 'NVIDIA 주행 모델과 그 데이터셋(PhysicalAI-AV). 데이터는 20초 clip 단위'],
    ['Semantic layer', 'ArtiFixer와 폐루프에 넘기는 주변 객체 정보: 객체 번호, 3D 상자, class, 속도, 골격, 객체 token'],
    ['track query', 'MOTR, StreamPETR 방식에서 객체 하나를 프레임 사이로 이어받아 추적하는 decoder query'],
    ['BEV', 'Bird’s Eye View. 자차 중심으로 위에서 내려다본 평면 좌표. 카메라 여러 대와 LiDAR를 한 좌표에서 합치는 데 씀']
  ],

  // 본문(첫 화면과 날짜별 기록)에서 각 용어가 처음 나오는 자리에 점선 밑줄을 긋고, 마우스를 올리면 easy 문장을 보여줌.
  // 위 glossary는 연구자용 정의, 여기는 전문 용어 없이 쓴 풀이. alt = 같은 뜻의 다른 표기
  terms: [
    { k: 'PSNR', easy: '만든 화면이 실제 사진과 얼마나 닮았는지 나타내는 점수. 높을수록 비슷함. 3 dB 오르면 화소 오차가 약 절반으로 줄어듦' },
    { k: 'dB', easy: 'PSNR 점수의 단위. 3 dB 오르면 화소 오차가 약 절반, 10 dB 오르면 10분의 1' },
    { k: 'Gaussian', easy: '3D 공간에 뿌린 작고 반투명한 색 덩어리. 수십만 개가 모여 장면 하나를 이룸' },
    { k: '3DGS', alt: ['3D Gaussian Splatting'], easy: 'Gaussian 덩어리를 공간에 뿌려 장면을 표현하고, 원하는 위치에서 사진처럼 그려 내는 방법' },
    { k: 'feed-forward', easy: '장면마다 오래 학습하지 않고, 미리 학습한 모델에 사진을 한 번 넣어 바로 결과를 얻는 방식' },
    { k: 'fine-tune', easy: '이미 학습된 모델을 우리 데이터로 조금 더 학습시켜 우리 환경에 맞추는 것' },
    { k: 'STORM', easy: '2초 분량 사진 20장을 넣으면 0.1초 안에 그 거리의 3D 장면을 만들어 주는 모델' },
    { k: 'ArtiFixer3D+', easy: 'ArtiFixer로 고친 화면을 다시 3D 장면 학습에 넣어, 어느 시점에서 봐도 고쳐진 모습이 나오게 하는 절차' },
    { k: 'ArtiFixer', easy: '3D 장면을 그린 영상에서 번지거나 빈 곳을 영상 생성 AI로 자연스럽게 채워 고치는 모델' },
    { k: 'Difix3D+', alt: ['Difix3D', 'Difix'], easy: '3D 장면을 그린 화면을 한 장씩 실제 사진처럼 다듬어 주는 AI' },
    { k: 'diffusion', easy: '잡음에서 시작해 조금씩 그림을 만들어 가는 생성 AI 방식' },
    { k: '폐루프', alt: ['closed loop'], easy: '주행 AI가 핸들을 꺾으면 다음 화면도 그만큼 바뀌는 시험. 실제 도로처럼 판단 결과가 다시 입력이 됨' },
    { k: 'open loop', easy: '녹화한 영상을 그대로 틀어 주는 시험. 주행 AI가 다르게 판단해도 화면은 바뀌지 않음' },
    { k: 'opacity', easy: '그려 낸 화면을 얼마나 믿을지 나타내는 값. 0이면 AI가 새로 그리고, 1이면 그대로 둠' },
    { k: 'latent', easy: 'AI 모델 안에서 쓰는 압축된 숫자 표현. 사람이 바로 읽을 수 있는 값은 아님' },
    { k: 'LiDAR', easy: '레이저를 쏘아 주변 물체까지의 거리를 재는 센서' },
    { k: '렌더', easy: '3D 장면을 원하는 카메라 위치에서 사진처럼 그려 내는 것' },
    { k: 'Alpamayo', alt: ['알파마요'], easy: 'NVIDIA의 주행 AI와, 그 AI를 만들 때 쓴 실제 주행 기록 데이터' },
    { k: 'clip', easy: '20초 분량의 주행 기록 하나' },
    { k: 'Genesis', easy: '물리 시뮬레이터. 바퀴와 서스펜션까지 계산해 가상 차량이 실제처럼 움직이게 함' },
    { k: 'Waymo 가중치', easy: 'Waymo 회사 데이터로 학습해 공개된 STORM 모델. 우리 데이터로 다시 학습하기 전의 출발점' },
    { k: '3D box', easy: '주변 차와 사람의 위치, 크기, 방향을 나타낸 3D 상자' },
    { k: 'top view', easy: '하늘에서 내려다본 시점' },
    { k: 'reality view', alt: ['Reality View'], easy: '차 위쪽에서 차와 주변을 함께 내려다보는 시점' },
    { k: 'Semantic layer', easy: '주변 차와 사람이 어디 있고 어떻게 움직이는지, 객체마다 번호를 붙여 정리한 정보. 영상 생성 AI와 주행 시험에 넘겨줌' },
    { k: 'BEV', easy: '하늘에서 내려다본 평면 지도. 화면에서는 겹쳐 보이는 앞차와 뒤차가 지도에서는 따로 놓임' },
    { k: 'track query', easy: '객체 하나를 맡아 프레임마다 따라가며 기억하는 AI 안의 칸' },
    { k: 'YOLO', easy: '사진 한 장에서 차와 사람의 상자를 빠르게 찾는 AI' },
    { k: 'ByteTrack', easy: '앞뒤 사진에서 많이 겹치는 상자끼리 같은 번호를 붙이는 규칙 기반 추적 방법' },
    { k: 'cross-attention', easy: '생성 AI가 그림을 그리면서 따로 받은 정보(여기서는 객체 목록)를 참고하는 방식' },
    { k: 'spatial RNN', easy: '자기 차 주변 땅을 칸으로 나눠, 칸마다 본 것을 기억해 두고 계속 고쳐 쓰는 기억 장치' }
  ],

  references: [
    ['STORM: Spatio-Temporal Reconstruction Model for Large-Scale Outdoor Scenes', 'ICLR 2025'],
    ['Difix3D+: Improving 3D Reconstructions with Single-Step Diffusion Models', 'CVPR 2025'],
    ['ArtiFixer', 'SIGGRAPH 2026, arXiv 2603.00492'],
    ['NVIDIA PhysicalAI-AV (Alpamayo) dataset', 'NVIDIA'],
    ['MOTR: End-to-End Multiple-Object Tracking with Transformer', 'ECCV 2022'],
    ['StreamPETR: Exploring Object-Centric Temporal Modeling for Efficient Multi-View 3D Object Detection', 'ICCV 2023'],
    ['ByteTrack: Multi-Object Tracking by Associating Every Detection Box', 'ECCV 2022'],
    ['Tesla AI Day 2021 (video module: feature queue, spatial RNN)', 'Tesla, 2021']
  ]
};
