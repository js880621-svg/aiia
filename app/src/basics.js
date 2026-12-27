// 기초 용어와 기초 상식. 주제 10개, 주제마다 용어 5개와 상식 5개(모두 그림 포함).
// 학습 탭에는 이 순서대로 하루에 용어 3개와 상식 3개씩 나온다(app/src/view.js의 dailyBasics, pickBasics). 17일이면 한 바퀴를 돈다.
//
// 항목의 형태
//   용어: { id, term, full(영어 원어), reading(한글 읽기), aliases(검색용 다른 이름·관련어), oneLine, explain, example, picture }
//   상식: { id, title(한 문장), explain, picture }
//   picture의 형태와 규칙은 app/src/picture.js에 있다.
//
// 고칠 때: 글자 수 한도와 그림 규칙은 test/content.test.mjs가 검사한다(npm test).
// aliases는 화면에 "같은 말"로 보여 주는 용도가 아니라 검색에서 찾기 쉽게 하는 낱말이다.

export const BASIC_SETS = [
  {
    "id": "d01",
    "theme": "컴퓨터와 대화하는 방법",
    "terms": [
      {
        "id": "gui",
        "term": "GUI",
        "full": "Graphical User Interface",
        "reading": "지유아이",
        "aliases": [
          "그래픽 사용자 인터페이스",
          "그래픽 인터페이스",
          "화면 조작"
        ],
        "oneLine": "아이콘과 버튼을 보고 눌러서 컴퓨터를 쓰는 방식.",
        "explain": "할 수 있는 일이 화면에 그림과 메뉴로 놓여 있어, 보고 고르면 됩니다. 식당에서 사진 메뉴판을 보고 주문하는 것과 비슷합니다. 챗봇 앱의 입력창과 전송 버튼도 GUI입니다.",
        "example": "휴대폰에서 카메라 아이콘을 눌러 사진을 찍는 것이 GUI를 쓰는 것입니다.",
        "picture": {
          "type": "pieces",
          "whole": "GUI 화면을 이루는 것",
          "parts": [
            "창",
            "아이콘",
            "버튼",
            "메뉴",
            "입력창"
          ],
          "caption": "눈에 보이는 것을 골라서 누릅니다"
        }
      },
      {
        "id": "cli",
        "term": "CLI",
        "full": "Command Line Interface",
        "reading": "씨엘아이",
        "aliases": [
          "명령줄 인터페이스",
          "명령줄",
          "터미널",
          "커맨드 라인",
          "시엘아이"
        ],
        "oneLine": "글자로 명령을 입력해서 컴퓨터를 쓰는 방식.",
        "explain": "버튼 대신 정해진 명령어를 한 줄씩 입력합니다. 처음에는 낯설지만, 명령을 글로 저장해 두면 같은 일을 쉽게 되풀이할 수 있습니다. 글을 다루는 AI가 컴퓨터에 일을 시킬 때도 자주 쓰입니다.",
        "example": "검은 창에 명령 한 줄을 써서 파일 수백 개의 이름을 한 번에 바꿉니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "keyboard",
              "label": "명령어 입력"
            },
            {
              "icon": "terminal",
              "label": "컴퓨터가 실행"
            },
            {
              "icon": "text",
              "label": "결과를 글로 표시"
            }
          ]
        }
      },
      {
        "id": "api",
        "term": "API",
        "full": "Application Programming Interface",
        "reading": "에이피아이",
        "aliases": [
          "응용 프로그램 인터페이스",
          "오픈 API",
          "프로그램 연결 창구"
        ],
        "oneLine": "프로그램끼리 일을 부탁하고 답을 받는 정해진 창구.",
        "explain": "식당 주방에 들어가지 않고 주문서로 음식을 시키는 것과 같습니다. 정해진 형식으로 요청하면 정해진 형식으로 답이 옵니다. 많은 앱이 API로 AI 모델에 질문을 보내고 답을 받습니다.",
        "example": "날씨 앱은 기상 정보 API에 물어보고 오늘 기온을 보여 줍니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "phone",
              "label": "앱이 요청"
            },
            {
              "icon": "plug",
              "label": "API 창구"
            },
            {
              "icon": "model",
              "label": "AI가 답 작성"
            },
            {
              "icon": "chat",
              "label": "앱에 표시"
            }
          ]
        }
      },
      {
        "id": "sdk",
        "term": "SDK",
        "full": "Software Development Kit",
        "reading": "에스디케이",
        "aliases": [
          "소프트웨어 개발 키트",
          "개발 키트",
          "개발 도구 모음"
        ],
        "oneLine": "특정 서비스나 기기에 맞는 앱을 만들 때 쓰는 도구 묶음.",
        "explain": "조립 가구 상자에 부품, 공구, 설명서가 함께 들어 있는 것과 비슷합니다. API를 직접 다루는 번거로운 일을 줄여 줍니다. AI 회사들도 자기 모델을 앱에 쉽게 붙이도록 SDK를 제공합니다.",
        "example": "개발자는 지도 SDK를 받아 자기 앱에 지도 화면을 넣습니다.",
        "picture": {
          "type": "pieces",
          "whole": "SDK 상자 속 구성품",
          "parts": [
            "코드 부품",
            "도구",
            "설명서",
            "예제"
          ],
          "caption": "구성은 SDK마다 조금씩 다릅니다"
        }
      },
      {
        "id": "plugin",
        "term": "플러그인",
        "full": "Plug-in",
        "reading": "",
        "aliases": [
          "plugin",
          "확장 프로그램",
          "애드온",
          "확장 기능"
        ],
        "oneLine": "이미 있는 프로그램에 끼워 기능을 더하는 작은 부품.",
        "explain": "청소기에 다른 솔을 끼우면 쓰임새가 늘어나는 것과 같습니다. 본체를 새로 만들지 않고 필요한 기능만 더합니다. AI 앱에 플러그인을 붙이면 일정 확인이나 문서 검색 같은 일을 맡길 수 있습니다.",
        "example": "인터넷 브라우저에 번역 플러그인을 더해 외국어 글을 읽습니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "window",
            "title": "기본 앱",
            "points": [
              "처음 있던 기능"
            ]
          },
          "right": {
            "icon": "puzzle",
            "title": "플러그인 추가",
            "points": [
              "처음 있던 기능",
              "새로 끼운 기능"
            ]
          },
          "caption": "본체는 그대로, 할 수 있는 일은 늘어납니다"
        }
      }
    ],
    "facts": [
      {
        "id": "f-d01-1",
        "title": "챗봇 화면과 답을 만드는 모델은 따로 있습니다",
        "explain": "우리가 보는 채팅창은 질문을 받고 답을 보여 주는 앱입니다. 글을 실제로 만드는 것은 그 뒤에 있는 AI 모델입니다. 그래서 채팅창 모습은 그대로인데 뒤의 모델만 바뀌는 일도 있습니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "chat",
            "title": "채팅 앱",
            "points": [
              "질문을 받는다",
              "답을 보여 준다"
            ]
          },
          "right": {
            "icon": "model",
            "title": "AI 모델",
            "points": [
              "글을 읽는다",
              "답을 만든다"
            ]
          },
          "caption": "앞에는 앱, 뒤에는 모델"
        }
      },
      {
        "id": "f-d01-2",
        "title": "명령어는 한 글자만 틀려도 대개 실행되지 않습니다",
        "explain": "일반 프로그램은 미리 정해 둔 명령만 알아듣습니다. 사람처럼 뜻을 짐작하지 않기 때문입니다. 반면 AI 챗봇은 오타가 조금 있어도 앞뒤 말에 맞춰 알맞은 답을 내놓는 편입니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "terminal",
            "title": "명령어",
            "points": [
              "정확히 써야 한다",
              "오타는 대개 오류"
            ]
          },
          "right": {
            "icon": "chat",
            "title": "AI 챗봇",
            "points": [
              "평소 말로 쓴다",
              "오타도 대개 통한다"
            ]
          }
        }
      },
      {
        "id": "f-d01-3",
        "title": "API 키가 새면 남이 쓴 요금을 내가 낼 수 있습니다",
        "explain": "API 키는 누가 요청했는지 알려 주는 비밀 열쇠입니다. 유료 서비스는 그 열쇠의 주인이 쓴 것으로 보고 요금을 매깁니다. 그래서 키는 비밀번호처럼 숨기고, 새어 나갔다면 바로 폐기해야 합니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "key",
              "label": "키가 새어 나감"
            },
            {
              "icon": "user",
              "label": "남이 몰래 사용"
            },
            {
              "icon": "coin",
              "label": "내게 요금 청구"
            }
          ]
        }
      },
      {
        "id": "f-d01-4",
        "title": "같은 AI 모델도 앱에 따라 답이 달라질 수 있습니다",
        "explain": "앱은 흔히 사용자의 질문에 자기만의 지시문이나 자료를 덧붙여 모델에 보냅니다. 말투, 답의 길이, 쓸 수 있는 도구도 앱이 정할 수 있습니다. 그래서 모델 이름이 같아도 쓰는 느낌이 다를 수 있습니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "question",
              "label": "내 질문"
            },
            {
              "icon": "pen",
              "label": "앱의 지시 추가"
            },
            {
              "icon": "model",
              "label": "같은 모델"
            },
            {
              "icon": "shuffle",
              "label": "앱마다 다른 답"
            }
          ]
        }
      },
      {
        "id": "f-d01-5",
        "title": "화면을 보고 직접 클릭하는 AI도 있습니다",
        "explain": "이런 AI는 화면을 사진처럼 받아 보고 어디를 누를지 정합니다. 누른 뒤에는 바뀐 화면을 다시 확인합니다. API가 없는 프로그램도 다룰 수 있지만, 잘못 누를 수 있어 사람의 확인이 필요합니다.",
        "picture": {
          "type": "cycle",
          "steps": [
            {
              "icon": "screen",
              "label": "화면 보기"
            },
            {
              "icon": "agent",
              "label": "누를 곳 정하기"
            },
            {
              "icon": "click",
              "label": "클릭하기"
            }
          ],
          "caption": "일이 끝날 때까지 되풀이합니다"
        }
      }
    ]
  },
  {
    "id": "d02",
    "theme": "컴퓨터의 몸",
    "terms": [
      {
        "id": "cpu",
        "term": "CPU",
        "full": "Central Processing Unit",
        "reading": "씨피유",
        "aliases": [
          "중앙처리장치",
          "프로세서",
          "컴퓨터 두뇌",
          "시피유"
        ],
        "oneLine": "프로그램의 명령을 차례로 처리하는 중심 부품.",
        "explain": "컴퓨터에서 여러 가지 일을 두루 맡는 만능 일꾼입니다. 복잡한 판단과 순서가 있는 일에 강합니다. AI를 돌릴 때도 자료를 준비하고 다른 부품에 일을 넘기는 역할을 합니다.",
        "example": "문서를 열고 글자를 입력할 때마다 CPU가 그 명령을 처리합니다.",
        "picture": {
          "type": "cycle",
          "steps": [
            {
              "icon": "download",
              "label": "명령 가져오기"
            },
            {
              "icon": "search",
              "label": "뜻 풀이하기"
            },
            {
              "icon": "chip",
              "label": "실행하기"
            }
          ],
          "caption": "이 과정을 아주 빠르게 되풀이합니다"
        }
      },
      {
        "id": "gpu",
        "term": "GPU",
        "full": "Graphics Processing Unit",
        "reading": "지피유",
        "aliases": [
          "그래픽처리장치",
          "그래픽카드"
        ],
        "oneLine": "단순한 계산을 한꺼번에 많이 하는 데 강한 부품.",
        "explain": "만능 일꾼 몇 명보다, 같은 일을 나눠 하는 많은 일꾼에 가깝습니다. AI는 곱셈과 덧셈을 엄청나게 많이 하는데, 이 계산은 나눠서 동시에 하기 좋습니다. 그래서 AI에 GPU가 널리 쓰입니다.",
        "example": "시험지 수천 장을 많은 사람이 나눠서 동시에 채점하는 것과 같습니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "user",
            "title": "CPU",
            "points": [
              "소수의 만능 일꾼",
              "복잡한 일에 강함"
            ]
          },
          "right": {
            "icon": "users",
            "title": "GPU",
            "points": [
              "수많은 단순 일꾼",
              "동시 계산에 강함"
            ]
          }
        }
      },
      {
        "id": "ram",
        "term": "메모리(RAM)",
        "full": "Random Access Memory",
        "reading": "램",
        "aliases": [
          "램",
          "RAM",
          "메모리",
          "주기억장치"
        ],
        "oneLine": "지금 쓰는 자료를 잠시 올려 두는 작업 공간.",
        "explain": "책상과 비슷합니다. 책상이 넓으면 여러 책을 펼쳐 놓고 빠르게 일할 수 있습니다. 보통 전원을 끄면 내용이 사라집니다. AI 모델도 실행하려면 메모리에 올려야 해서 용량이 중요합니다.",
        "example": "컴퓨터가 갑자기 꺼지면 메모리에만 있던, 저장하지 않은 글이 사라집니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "memory",
            "title": "메모리",
            "points": [
              "일하는 책상",
              "끄면 사라진다"
            ]
          },
          "right": {
            "icon": "folder",
            "title": "저장 장치",
            "points": [
              "보관하는 책장",
              "꺼도 남는다"
            ]
          }
        }
      },
      {
        "id": "server",
        "term": "서버",
        "full": "Server",
        "reading": "",
        "aliases": [
          "서버 컴퓨터",
          "웹 서버"
        ],
        "oneLine": "다른 기기의 요청을 받아 답을 보내 주는 컴퓨터.",
        "explain": "손님의 주문을 기다렸다가 음식을 내주는 식당과 비슷합니다. 많은 사람이 언제든 접속할 수 있도록 보통 늘 켜 둡니다. 온라인 챗봇에 보낸 질문도 회사의 서버로 가서 처리됩니다.",
        "example": "웹사이트 주소를 입력하면 서버가 그 페이지를 보내 줍니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "laptop",
              "label": "내 기기가 요청"
            },
            {
              "icon": "server",
              "label": "서버가 처리"
            },
            {
              "icon": "mail",
              "label": "답을 돌려줌"
            }
          ]
        }
      },
      {
        "id": "cloud",
        "term": "클라우드",
        "full": "Cloud Computing",
        "reading": "",
        "aliases": [
          "cloud",
          "클라우드 컴퓨팅",
          "클라우드 서비스"
        ],
        "oneLine": "남의 컴퓨터를 인터넷으로 필요한 만큼 빌려 쓰는 방식.",
        "explain": "발전소를 짓지 않고 전기를 끌어다 쓰는 것과 비슷합니다. 이름은 구름이지만 실제로는 건물 안의 컴퓨터들입니다. 비싼 AI용 장비를 사지 않아도 빌려 쓸 수 있어 AI 개발에 많이 쓰입니다.",
        "example": "휴대폰 사진을 온라인에 보관하고 노트북에서 꺼내 봅니다.",
        "picture": {
          "type": "nest",
          "layers": [
            "클라우드",
            "데이터센터",
            "서버",
            "CPU와 GPU"
          ],
          "caption": "구름 속을 들여다보면 진짜 컴퓨터가 있습니다"
        }
      }
    ],
    "facts": [
      {
        "id": "f-d02-1",
        "title": "GPU는 원래 그래픽을 그리려고 만든 부품입니다",
        "explain": "화면의 수많은 점을 빠르게 칠하려면 비슷한 계산을 동시에 해야 합니다. 그런데 AI에 필요한 계산도 이와 성격이 비슷했습니다. 그래서 게임 화면에 쓰이던 부품이 AI에도 쓰이게 되었습니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "image",
              "label": "그래픽 그리기"
            },
            {
              "icon": "calc",
              "label": "동시 계산 능력"
            },
            {
              "icon": "model",
              "label": "AI에도 활용"
            }
          ]
        }
      },
      {
        "id": "f-d02-2",
        "title": "컴퓨터가 빨라도 메모리가 작으면 큰 AI는 버겁습니다",
        "explain": "AI 모델은 수많은 숫자로 이루어진 큰 파일입니다. 이 숫자들이 메모리에 다 들어가지 않으면 실행이 안 되거나 매우 느려집니다. 그래서 내 컴퓨터에서 AI를 돌릴 때는 컴퓨터와 그래픽카드의 메모리 용량부터 확인합니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "check",
            "title": "메모리 충분",
            "points": [
              "모델이 다 들어감",
              "원활하게 실행"
            ]
          },
          "right": {
            "icon": "warning",
            "title": "메모리 부족",
            "points": [
              "모델이 넘침",
              "느리거나 실패"
            ]
          }
        }
      },
      {
        "id": "f-d02-3",
        "title": "낡은 휴대폰으로도 뛰어난 AI를 쓸 수 있습니다",
        "explain": "온라인 AI 서비스는 어려운 계산을 멀리 있는 서버가 맡습니다. 내 휴대폰은 질문을 보내고 답을 보여 주기만 하면 됩니다. 그래서 앱이나 웹페이지만 제대로 열리면, 답의 수준은 휴대폰 성능과 거의 관계가 없습니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "phone",
            "title": "내 휴대폰",
            "points": [
              "질문 보내기",
              "답 보여 주기"
            ]
          },
          "right": {
            "icon": "server",
            "title": "먼 곳의 서버",
            "points": [
              "어려운 계산",
              "답 만들기"
            ]
          },
          "caption": "힘든 일은 서버가 맡습니다"
        }
      },
      {
        "id": "f-d02-4",
        "title": "AI 데이터센터에는 열을 식히는 장치가 꼭 필요합니다",
        "explain": "컴퓨터가 쓰는 전기는 거의 모두 열로 바뀝니다. 계산을 많이 할수록 뜨거워지고, 너무 뜨거우면 느려지거나 고장 날 수 있습니다. 그래서 데이터센터는 바람이나 물로 장비를 식힙니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "bolt",
              "label": "전기 사용"
            },
            {
              "icon": "chip",
              "label": "많은 계산"
            },
            {
              "icon": "thermo",
              "label": "열 발생"
            },
            {
              "icon": "building",
              "label": "식히는 설비"
            }
          ]
        }
      },
      {
        "id": "f-d02-5",
        "title": "인터넷 없이 내 기기에서 돌아가는 AI도 있습니다",
        "explain": "크기를 줄인 모델은 휴대폰이나 노트북 안에서 바로 실행할 수 있습니다. 자료를 밖으로 보내지 않고 처리할 수 있는 것이 장점입니다. 대신 큰 모델보다 할 수 있는 일이 적은 편입니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "lock",
            "title": "기기 속 AI",
            "points": [
              "인터넷 없이 가능",
              "작은 모델"
            ]
          },
          "right": {
            "icon": "cloud",
            "title": "클라우드 AI",
            "points": [
              "인터넷 필요",
              "큰 모델도 가능"
            ]
          }
        }
      }
    ]
  },
  {
    "id": "d03",
    "theme": "AI의 큰 지도",
    "terms": [
      {
        "id": "ai",
        "term": "인공지능(AI)",
        "full": "Artificial Intelligence",
        "reading": "에이아이",
        "aliases": [
          "인공지능",
          "AI",
          "에이아이"
        ],
        "oneLine": "사람의 지능이 필요한 일을 컴퓨터가 하게 하는 기술.",
        "explain": "보고, 듣고, 읽고, 판단하는 일을 컴퓨터가 하도록 만드는 분야 전체를 부르는 말입니다. 머신러닝과 챗봇도 모두 이 큰 이름 안에 들어갑니다. 그래서 AI라는 말만으로는 어떤 기술인지 알기 어렵습니다.",
        "example": "사진 앱이 같은 사람의 얼굴끼리 모아 주는 것도 인공지능입니다.",
        "picture": {
          "type": "pieces",
          "whole": "인공지능이 맡는 일",
          "parts": [
            "보기",
            "듣기",
            "읽기",
            "말하기",
            "판단하기"
          ],
          "caption": "여러 능력을 아우르는 큰 이름입니다"
        }
      },
      {
        "id": "machine-learning",
        "term": "머신러닝",
        "full": "Machine Learning",
        "reading": "",
        "aliases": [
          "기계학습",
          "기계 학습",
          "ML"
        ],
        "oneLine": "컴퓨터가 많은 예시에서 규칙을 스스로 찾는 방법.",
        "explain": "사람이 규칙을 하나하나 적어 주는 대신, 예시를 많이 보여 주고 공통점을 찾게 합니다. 찾아낸 규칙은 처음 보는 문제에도 적용합니다. 오늘날 쓰이는 AI의 상당수가 이 방법으로 만들어집니다.",
        "example": "스팸 메일과 정상 메일을 많이 보여 주면 새로 온 스팸도 가려내게 됩니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "folder",
              "label": "많은 예시"
            },
            {
              "icon": "search",
              "label": "공통점 찾기"
            },
            {
              "icon": "check",
              "label": "새 문제에 적용"
            }
          ]
        }
      },
      {
        "id": "deep-learning",
        "term": "딥러닝",
        "full": "Deep Learning",
        "reading": "",
        "aliases": [
          "심층학습",
          "심층 학습",
          "인공신경망",
          "신경망"
        ],
        "oneLine": "계산 층을 여러 겹 쌓아 배우는 머신러닝 방법.",
        "explain": "정보가 여러 층을 차례로 지나며 단순한 특징이 복잡한 특징으로 합쳐집니다. 사진, 소리, 글처럼 규칙을 말로 적기 어려운 자료에 강합니다. 요즘 챗봇과 그림 AI의 바탕이 되는 기술입니다.",
        "example": "휴대폰이 사진 속 글자를 읽어 내는 기능에 딥러닝이 흔히 쓰입니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "image",
              "label": "사진"
            },
            {
              "icon": "pen",
              "label": "선과 모서리"
            },
            {
              "icon": "eye",
              "label": "눈과 귀 모양"
            },
            {
              "icon": "check",
              "label": "고양이"
            }
          ],
          "caption": "층을 지날수록 복잡한 특징을 찾습니다"
        }
      },
      {
        "id": "generative-ai",
        "term": "생성형 AI",
        "full": "Generative AI",
        "reading": "생성형 에이아이",
        "aliases": [
          "생성 AI",
          "생성형 인공지능",
          "젠AI",
          "GenAI"
        ],
        "oneLine": "글, 그림, 소리 같은 새 결과물을 만드는 AI.",
        "explain": "많은 자료에서 배운 특징을 바탕으로 새로운 글이나 그림을 만들어 냅니다. 주어진 것을 분류하거나 점수를 매기는 AI와는 하는 일이 다릅니다. 챗봇과 그림 AI가 대표적입니다.",
        "example": "'바닷가의 고양이'라고 적으면 그에 맞는 그림을 그려 줍니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "filter",
            "title": "구분하는 AI",
            "points": [
              "스팸인지 판단",
              "고양이인지 판단"
            ]
          },
          "right": {
            "icon": "palette",
            "title": "만드는 AI",
            "points": [
              "메일 초안 쓰기",
              "고양이 그리기"
            ]
          }
        }
      },
      {
        "id": "llm",
        "term": "LLM",
        "full": "Large Language Model",
        "reading": "엘엘엠",
        "aliases": [
          "대규모 언어 모델",
          "거대 언어 모델",
          "대형 언어 모델",
          "언어 모델"
        ],
        "oneLine": "아주 많은 글을 학습해 글을 읽고 쓰는 AI 모델.",
        "explain": "많은 글에서 말이 이어지는 방식을 배운 모델입니다. 질문에 답하기, 요약, 번역, 코드 쓰기처럼 글로 하는 여러 일을 한 모델이 해냅니다. 대화형 AI 서비스의 핵심 부품입니다.",
        "example": "긴 회의록을 붙여 넣고 세 줄로 요약해 달라고 할 수 있습니다.",
        "picture": {
          "type": "nest",
          "layers": [
            "인공지능",
            "머신러닝",
            "딥러닝",
            "LLM"
          ],
          "caption": "큰 이름 안에 작은 이름이 들어 있습니다"
        }
      }
    ],
    "facts": [
      {
        "id": "f-d03-1",
        "title": "챗봇이 나오기 전에도 AI는 생활 속에 있었습니다",
        "explain": "스팸 메일 거르기, 영상 추천, 길 안내의 도착 시간 예측에는 오래전부터 AI 기술이 쓰였습니다. 화면에 AI라고 적혀 있지 않아 눈에 띄지 않았을 뿐입니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "mail",
              "label": "메일 도착"
            },
            {
              "icon": "filter",
              "label": "AI가 살펴봄"
            },
            {
              "icon": "folder",
              "label": "스팸함으로"
            }
          ],
          "caption": "조용히 일하는 AI의 예"
        }
      },
      {
        "id": "f-d03-2",
        "title": "모든 AI가 스스로 배우는 것은 아닙니다",
        "explain": "사람이 '이러면 이렇게 하라'는 규칙을 직접 적어 만든 AI도 있습니다. 규칙 방식은 이유를 확인하기 쉽지만, 적어 두지 않은 상황에는 약합니다. 그래서 일에 따라 알맞은 방식을 고릅니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "list",
            "title": "규칙 방식",
            "points": [
              "사람이 규칙 작성",
              "이유를 알기 쉽다"
            ]
          },
          "right": {
            "icon": "chart",
            "title": "학습 방식",
            "points": [
              "예시에서 배움",
              "복잡한 일에 강하다"
            ]
          }
        }
      },
      {
        "id": "f-d03-3",
        "title": "바둑을 잘 두는 AI도 번역은 못 할 수 있습니다",
        "explain": "많은 AI는 한 가지 일에 맞춰 만들어집니다. 바둑만 익힌 AI는 아무리 강해도 다른 일은 배운 적이 없습니다. 그래서 한 분야의 실력으로 다른 분야의 실력을 짐작하면 안 됩니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "target",
            "title": "바둑 AI",
            "points": [
              "바둑은 잘 둔다",
              "번역은 못 한다"
            ]
          },
          "right": {
            "icon": "lang",
            "title": "번역 AI",
            "points": [
              "번역은 잘한다",
              "바둑은 못 둔다"
            ]
          }
        }
      },
      {
        "id": "f-d03-4",
        "title": "많은 그림 AI는 무작위 점을 다듬어 그림을 만듭니다",
        "explain": "널리 쓰이는 방식 중 하나는 무작위 점으로 가득한 화면에서 출발합니다. 설명에 맞게 어지러운 점을 조금씩 걷어 내면 그림이 드러납니다. 시작 화면이 달라지면 같은 설명에도 다른 그림이 나옵니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "shuffle",
              "label": "무작위 점"
            },
            {
              "icon": "filter",
              "label": "조금씩 걷어 냄"
            },
            {
              "icon": "image",
              "label": "완성된 그림"
            }
          ]
        }
      },
      {
        "id": "f-d03-5",
        "title": "인공 신경망은 뇌를 그대로 옮긴 것이 아닙니다",
        "explain": "신경망이라는 이름은 뇌의 신경세포에서 아이디어를 얻어 붙었습니다. 그러나 실제로는 숫자를 곱하고 더하는 계산의 묶음입니다. 이름만 보고 사람처럼 생각하거나 느낀다고 여기면 오해하기 쉽습니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "user",
            "title": "사람의 뇌",
            "points": [
              "살아 있는 세포",
              "몸과 함께 움직임"
            ]
          },
          "right": {
            "icon": "calc",
            "title": "인공 신경망",
            "points": [
              "숫자 계산의 묶음",
              "컴퓨터에서 실행"
            ]
          },
          "caption": "이름은 닮았지만 다른 것입니다"
        }
      }
    ]
  },
  {
    "id": "d04",
    "theme": "모델이 글을 읽는 법",
    "terms": [
      {
        "id": "token",
        "term": "토큰",
        "full": "Token",
        "reading": "",
        "aliases": [
          "말 조각",
          "글 조각",
          "토큰화",
          "tokenization"
        ],
        "oneLine": "모델이 글을 읽고 쓸 때 쓰는 작은 조각.",
        "explain": "모델은 글을 단어나 단어의 일부 같은 조각으로 잘라서 다룹니다. 한 번에 다룰 수 있는 글의 길이도 토큰 수로 잽니다. AI 서비스의 사용 요금도 토큰 수로 매기는 경우가 많습니다.",
        "example": "긴 문서를 넣을수록 토큰이 많아져 처리할 양이 늘어납니다.",
        "picture": {
          "type": "pieces",
          "whole": "오늘 날씨가 좋습니다",
          "parts": [
            "오늘",
            "날씨",
            "가",
            "좋",
            "습니다"
          ],
          "caption": "예시이며, 자르는 방식은 모델마다 다릅니다"
        }
      },
      {
        "id": "embedding",
        "term": "임베딩",
        "full": "Embedding",
        "reading": "",
        "aliases": [
          "벡터",
          "임베딩 벡터",
          "의미 좌표"
        ],
        "oneLine": "말의 뜻을 여러 개의 숫자로 나타낸 것.",
        "explain": "단어나 문장을 숫자 묶음으로 바꾸어 지도 위의 위치처럼 다룹니다. 뜻이 비슷한 말은 가까이, 다른 말은 멀리 놓입니다. 그래서 글자가 달라도 뜻이 비슷한 자료를 찾을 수 있습니다.",
        "example": "'환불'로 검색해도 '돈을 돌려받는 법'이라는 글을 찾아냅니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "pin",
            "title": "가까운 위치",
            "points": [
              "강아지와 고양이",
              "둘 다 반려동물"
            ]
          },
          "right": {
            "icon": "map",
            "title": "먼 위치",
            "points": [
              "강아지와 냉장고",
              "서로 관련이 적다"
            ]
          },
          "caption": "뜻의 거리를 숫자로 잽니다"
        }
      },
      {
        "id": "context-window",
        "term": "컨텍스트 윈도우",
        "full": "Context Window",
        "reading": "",
        "aliases": [
          "컨텍스트 창",
          "문맥 창",
          "컨텍스트 길이",
          "맥락 창"
        ],
        "oneLine": "모델이 한 번에 살펴볼 수 있는 글의 최대 분량.",
        "explain": "질문, 앞선 대화, 첨부한 자료와 모델의 답이 모두 이 안에 들어가야 합니다. 책상 크기가 정해져 있어 펼칠 수 있는 종이 수에 한계가 있는 것과 같습니다. 자리가 모자라면 일부 내용이 빠지거나 요약될 수 있습니다.",
        "example": "대화가 아주 길어지면 챗봇이 처음에 한 말을 놓칠 수 있습니다.",
        "picture": {
          "type": "pieces",
          "whole": "컨텍스트 윈도우",
          "parts": [
            "기본 지침",
            "앞선 대화",
            "첨부 자료",
            "내 질문",
            "답변"
          ],
          "caption": "정해진 자리를 함께 나누어 씁니다"
        }
      },
      {
        "id": "prompt",
        "term": "프롬프트",
        "full": "Prompt",
        "reading": "",
        "aliases": [
          "지시문",
          "명령문",
          "질문 입력",
          "프롬프트 엔지니어링"
        ],
        "oneLine": "AI에게 원하는 일을 전하려고 입력하는 글.",
        "explain": "질문, 부탁, 참고 자료처럼 모델에게 건네는 내용이 모두 프롬프트입니다. 모델은 주어진 글을 바탕으로 답을 만듭니다. 그래서 목적과 조건을 분명히 적을수록 원하는 답에 가까워지기 쉽습니다.",
        "example": "'초등학생에게 설명하듯 세 문장으로 써 줘'도 프롬프트입니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "question",
            "title": "막연한 부탁",
            "points": [
              "여행 계획 짜 줘",
              "뻔한 답이 되기 쉽다"
            ]
          },
          "right": {
            "icon": "target",
            "title": "분명한 부탁",
            "points": [
              "부모님과 부산 1박",
              "상황에 맞기 쉽다"
            ]
          }
        }
      },
      {
        "id": "hallucination",
        "term": "환각",
        "full": "Hallucination",
        "reading": "",
        "aliases": [
          "할루시네이션",
          "AI 환각",
          "거짓 답변",
          "지어낸 답"
        ],
        "oneLine": "AI가 사실이 아닌 내용을 그럴듯하게 말하는 현상.",
        "explain": "모델은 자연스럽게 이어지는 글을 만들도록 배웠기 때문에, 모르는 내용도 매끄럽게 지어낼 수 있습니다. 말투만으로는 틀린 답을 알아채기 어렵습니다. 중요한 내용은 원래 출처를 확인해야 합니다.",
        "example": "세상에 없는 책의 제목과 저자를 자연스럽게 소개하기도 합니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "question",
              "label": "잘 모르는 질문"
            },
            {
              "icon": "model",
              "label": "그럴듯하게 이음"
            },
            {
              "icon": "warning",
              "label": "틀린 답"
            },
            {
              "icon": "search",
              "label": "출처 확인 필요"
            }
          ]
        }
      }
    ],
    "facts": [
      {
        "id": "f-d04-1",
        "title": "모델은 단어 속 글자 수를 세다가 틀리기도 합니다",
        "explain": "모델은 보통 글자를 하나씩 보지 않고 묶음으로 받아들입니다. 그래서 어려운 글은 잘 요약하면서도 글자 세기 같은 쉬운 일에서 실수할 수 있습니다. 사람에게 쉬운 일이 모델에게도 늘 쉬운 것은 아닙니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "eye",
            "title": "사람의 눈",
            "points": [
              "바 / 나 / 나",
              "글자가 하나씩 보임"
            ]
          },
          "right": {
            "icon": "model",
            "title": "모델의 입력",
            "points": [
              "바나나",
              "한 묶음일 수 있음"
            ]
          }
        }
      },
      {
        "id": "f-d04-2",
        "title": "같은 질문을 해도 답이 달라질 수 있습니다",
        "explain": "모델은 다음에 올 말의 후보마다 확률을 매깁니다. 많은 챗봇은 늘 1등만 고르지 않고 확률에 따라 뽑습니다. 그래서 답이 마음에 들지 않으면 다시 물어보는 것도 방법입니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "list",
              "label": "다음 말 후보"
            },
            {
              "icon": "dice",
              "label": "확률로 뽑기"
            },
            {
              "icon": "text",
              "label": "달라질 수 있는 답"
            }
          ]
        }
      },
      {
        "id": "f-d04-3",
        "title": "같은 뜻의 글도 언어마다 토큰 수가 다를 수 있습니다",
        "explain": "글을 자르는 기준은 많은 글에서 자주 나온 조각을 바탕으로 만듭니다. 영어 자료가 많으면 영어는 큰 조각으로, 다른 언어는 잘게 나뉘기 쉽습니다. 그러면 같은 내용도 처리할 양이 달라집니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "lang",
            "title": "자료가 많은 말",
            "points": [
              "큰 조각으로 나뉨",
              "토큰이 적은 편"
            ]
          },
          "right": {
            "icon": "scissors",
            "title": "자료가 적은 말",
            "points": [
              "잘게 나뉨",
              "토큰이 많은 편"
            ]
          },
          "caption": "차이의 크기는 모델마다 다릅니다"
        }
      },
      {
        "id": "f-d04-4",
        "title": "챗봇은 답할 때마다 앞선 대화를 다시 참고합니다",
        "explain": "모델 자체는 방금 나눈 대화를 따로 외워 두지 않습니다. 보통 앱이 앞선 대화를 새 질문과 함께 다시 건네줍니다. 그래서 주제가 바뀌면 새 대화를 여는 편이 깔끔합니다.",
        "picture": {
          "type": "cycle",
          "steps": [
            {
              "icon": "chat",
              "label": "새 질문"
            },
            {
              "icon": "history",
              "label": "앞 대화와 묶기"
            },
            {
              "icon": "model",
              "label": "모델이 답함"
            },
            {
              "icon": "list",
              "label": "대화에 덧붙임"
            }
          ]
        }
      },
      {
        "id": "f-d04-5",
        "title": "참고 자료를 함께 주면 답이 더 정확해지기 쉽습니다",
        "explain": "자료가 없으면 모델은 학습할 때 익힌 내용에 기대어 답합니다. 문서를 붙여 주면 그 안의 내용을 보고 답할 수 있습니다. 다만 자료를 잘못 읽을 수도 있으니 중요한 부분은 직접 확인해야 합니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "book",
              "label": "자료 붙이기"
            },
            {
              "icon": "model",
              "label": "자료 보고 답함"
            },
            {
              "icon": "check",
              "label": "원문과 대조"
            }
          ],
          "caption": "책을 펴 놓고 푸는 시험과 비슷합니다"
        }
      }
    ]
  },
  {
    "id": "d05",
    "theme": "모델이 만들어지는 과정",
    "terms": [
      {
        "id": "dataset",
        "term": "데이터셋",
        "full": "Dataset",
        "reading": "",
        "aliases": [
          "데이터 세트",
          "학습 데이터",
          "훈련 데이터",
          "자료 모음"
        ],
        "oneLine": "AI를 가르치거나 시험하려고 모아 정리한 자료.",
        "explain": "글, 사진, 소리 같은 자료를 목적에 맞게 모아 정리한 묶음입니다. 모델에게는 교과서와 같아서 내용이 좋아야 잘 배웁니다. 그래서 중복되거나 잘못된 자료를 걸러 내는 일이 중요합니다.",
        "example": "고양이와 개 사진에 이름표를 붙여 모아 두면 데이터셋이 됩니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "download",
              "label": "자료 모으기"
            },
            {
              "icon": "filter",
              "label": "나쁜 자료 빼기"
            },
            {
              "icon": "database",
              "label": "데이터셋 완성"
            }
          ]
        }
      },
      {
        "id": "training",
        "term": "학습",
        "full": "Training",
        "reading": "",
        "aliases": [
          "훈련",
          "트레이닝",
          "모델 학습",
          "AI 학습"
        ],
        "oneLine": "예시를 보며 모델 속 숫자를 조금씩 고치는 과정.",
        "explain": "모델이 답을 예측하면 정답과 비교해, 덜 틀리는 쪽으로 내부 숫자를 고칩니다. 이 일을 수없이 되풀이하면 예측이 점점 나아집니다. 큰 모델의 학습에는 많은 컴퓨터와 전기, 시간이 듭니다.",
        "example": "문제를 풀고 채점하며 틀린 부분을 고쳐 가는 연습과 비슷합니다.",
        "picture": {
          "type": "cycle",
          "steps": [
            {
              "icon": "book",
              "label": "예시 보기"
            },
            {
              "icon": "question",
              "label": "답 예측"
            },
            {
              "icon": "scale",
              "label": "정답과 비교"
            },
            {
              "icon": "tool",
              "label": "숫자 고치기"
            }
          ]
        }
      },
      {
        "id": "parameter",
        "term": "파라미터",
        "full": "Parameter",
        "reading": "",
        "aliases": [
          "매개변수",
          "가중치",
          "weight"
        ],
        "oneLine": "학습하면서 맞춰지는 모델 속의 숫자.",
        "explain": "모델이 배운 것은 문장이 아니라 수많은 숫자에 담깁니다. 이 숫자들이 입력을 어떤 답으로 바꿀지 정합니다. 수가 많으면 더 복잡한 것을 배울 수 있지만, 실행에 드는 메모리와 계산도 늘어납니다.",
        "example": "소리를 맞추려고 돌리는 조절 손잡이가 아주 많은 것과 같습니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "shuffle",
            "title": "학습 전",
            "points": [
              "숫자가 무작위",
              "엉뚱한 답"
            ]
          },
          "right": {
            "icon": "gauge",
            "title": "학습 후",
            "points": [
              "숫자가 맞춰짐",
              "쓸 만한 답"
            ]
          },
          "caption": "바뀐 것은 모델 속의 숫자입니다"
        }
      },
      {
        "id": "fine-tuning",
        "term": "파인튜닝",
        "full": "Fine-tuning",
        "reading": "",
        "aliases": [
          "미세 조정",
          "미세조정",
          "추가 학습",
          "파인 튜닝"
        ],
        "oneLine": "이미 배운 모델을 특정 목적에 맞게 더 가르치는 일.",
        "explain": "처음부터 새로 만드는 대신, 기본기를 갖춘 모델에 필요한 예시를 더 보여 줍니다. 비교적 적은 자료로 말투나 특정 업무에 맞출 수 있습니다. 질문만 바꾸는 것과 달리 모델의 숫자가 바뀝니다.",
        "example": "상담 기록으로 더 가르쳐 고객 상담 말투에 맞춥니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "model",
              "label": "기본 모델"
            },
            {
              "icon": "book",
              "label": "상담 예시 추가"
            },
            {
              "icon": "target",
              "label": "상담용 모델"
            }
          ]
        }
      },
      {
        "id": "inference",
        "term": "추론",
        "full": "Inference",
        "reading": "",
        "aliases": [
          "인퍼런스",
          "모델 실행",
          "AI 추론",
          "예측 실행"
        ],
        "oneLine": "학습을 마친 모델이 새 입력에 답을 내는 과정.",
        "explain": "우리가 챗봇에 질문하고 답을 받는 순간이 추론입니다. 학습은 만들 때 하는 일이고, 추론은 쓸 때마다 하는 일입니다. 차근차근 따져 생각한다는 뜻의 추론과는 글자만 같고 뜻이 다릅니다.",
        "example": "번역 앱에 문장을 넣고 결과를 받을 때마다 추론이 일어납니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "school",
            "title": "학습",
            "points": [
              "만들 때 한다",
              "모델의 숫자가 변함"
            ]
          },
          "right": {
            "icon": "chat",
            "title": "추론",
            "points": [
              "쓸 때마다 한다",
              "답을 만들어 냄"
            ]
          }
        }
      }
    ],
    "facts": [
      {
        "id": "f-d05-1",
        "title": "대화 중에 고쳐 줘도 모델은 바로 바뀌지 않습니다",
        "explain": "챗봇이 고친 내용을 따르는 것은 그 말이 대화에 남아 있기 때문입니다. 모델 속의 숫자는 보통 그대로입니다. 서비스에 따라 대화를 나중의 학습에 쓰기도 하므로 설정을 확인하는 것이 좋습니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "chat",
            "title": "대화 내용",
            "points": [
              "고친 말이 남는다",
              "답에 반영된다"
            ]
          },
          "right": {
            "icon": "lock",
            "title": "모델 자체",
            "points": [
              "숫자는 그대로",
              "학습은 따로 한다"
            ]
          }
        }
      },
      {
        "id": "f-d05-2",
        "title": "모델은 학습이 끝난 뒤의 소식을 저절로 알지 못합니다",
        "explain": "모델은 자료를 모은 시점까지의 내용만 배웁니다. 그 뒤의 일을 알려면 웹 검색을 쓰거나 사람이 자료를 넣어 주어야 합니다. 최신 소식을 물을 때는 검색을 했는지 살펴보면 좋습니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "database",
              "label": "자료 수집 마감"
            },
            {
              "icon": "news",
              "label": "새 소식 발생"
            },
            {
              "icon": "globe",
              "label": "검색으로 보충"
            }
          ]
        }
      },
      {
        "id": "f-d05-3",
        "title": "자료가 한쪽으로 치우치면 답도 치우칠 수 있습니다",
        "explain": "모델은 자료에 자주 나온 모습을 당연한 것처럼 배웁니다. 의사가 늘 남성으로 나온 자료로 배우면 의사를 남성으로 그리기 쉽습니다. 컴퓨터가 내놓은 답이라고 해서 늘 공정한 것은 아닙니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "scale",
              "label": "치우친 자료"
            },
            {
              "icon": "school",
              "label": "그대로 배움"
            },
            {
              "icon": "warning",
              "label": "치우친 답"
            }
          ]
        }
      },
      {
        "id": "f-d05-4",
        "title": "모델의 실력은 배운 적 없는 문제로 재야 합니다",
        "explain": "이미 본 문제로 시험하면 이해했는지 외웠는지 구별하기 어렵습니다. 그래서 자료 일부를 미리 떼어 두었다가 시험에 씁니다. 시험 문제가 학습 자료에 섞이면 점수가 실제 실력보다 높게 나올 수 있습니다.",
        "picture": {
          "type": "pieces",
          "whole": "모은 자료 전체",
          "parts": [
            "학습용",
            "점검용",
            "시험용"
          ],
          "caption": "점검용은 중간에, 시험용은 마지막에 씁니다"
        }
      },
      {
        "id": "f-d05-5",
        "title": "큰 모델이 작은 모델의 선생님이 되기도 합니다",
        "explain": "큰 모델이 내놓은 답을 예시로 삼아 작은 모델을 가르치는 방법이 있습니다. 이를 증류라고 부릅니다. 작은 모델은 계산이 적게 들어 휴대폰 같은 기기에서 쓰기 좋지만, 큰 모델의 능력을 모두 물려받기는 어렵습니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "server",
              "label": "큰 모델"
            },
            {
              "icon": "text",
              "label": "모범 답안"
            },
            {
              "icon": "phone",
              "label": "작은 모델"
            }
          ],
          "caption": "선생님의 답안을 보고 배우는 셈입니다"
        }
      }
    ]
  },
  {
    "id": "d06",
    "theme": "모델에게 일 시키기",
    "terms": [
      {
        "id": "system-prompt",
        "term": "시스템 프롬프트",
        "full": "System Prompt",
        "reading": "",
        "aliases": [
          "시스템 지시문",
          "시스템 메시지",
          "기본 지시문"
        ],
        "oneLine": "대화가 시작되기 전에 AI에게 미리 주는 기본 지시문.",
        "explain": "AI의 역할, 말투, 지켜야 할 규칙을 서비스 제작자가 미리 적어 둔 글입니다. 사용자에게는 보통 보이지 않지만 답변 전체에 영향을 줍니다. 같은 모델도 이 글이 다르면 다르게 행동합니다.",
        "example": "쇼핑몰 챗봇이 늘 존댓말로 배송 안내를 하는 것은 미리 받은 지시 때문입니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "pin",
              "label": "기본 지시문"
            },
            {
              "icon": "user",
              "label": "사용자 질문"
            },
            {
              "icon": "model",
              "label": "둘 다 읽는 모델"
            },
            {
              "icon": "chat",
              "label": "지시에 맞는 답"
            }
          ],
          "caption": "기본 지시문은 질문 앞에 함께 놓입니다"
        }
      },
      {
        "id": "rag",
        "term": "RAG",
        "full": "Retrieval-Augmented Generation",
        "reading": "래그",
        "aliases": [
          "검색 증강 생성",
          "알에이지",
          "검색 기반 생성"
        ],
        "oneLine": "관련 자료를 먼저 찾아 읽힌 뒤 답하게 하는 방법.",
        "explain": "질문이 들어오면 문서 더미에서 관련 부분을 찾아 질문과 함께 모델에게 건넵니다. 모델은 그 자료를 참고해 답합니다. 모델을 다시 학습시키지 않고도 회사 문서나 새 소식을 답에 반영할 수 있습니다.",
        "example": "책을 펴 놓고 보는 시험처럼, 사내 규정집에서 해당 쪽을 찾아 읽고 답합니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "question",
              "label": "질문"
            },
            {
              "icon": "search",
              "label": "관련 자료 찾기"
            },
            {
              "icon": "book",
              "label": "자료 읽기"
            },
            {
              "icon": "chat",
              "label": "자료 보고 답변"
            }
          ]
        }
      },
      {
        "id": "tool-use",
        "term": "도구 사용",
        "full": "Tool Use",
        "reading": "",
        "aliases": [
          "함수 호출",
          "Function Calling",
          "Tool Calling",
          "툴 사용"
        ],
        "oneLine": "모델이 검색, 계산 같은 외부 기능을 불러 쓰는 것.",
        "explain": "모델은 기본적으로 글을 만들어 내는 프로그램입니다. 여기에 검색이나 계산기 같은 도구를 연결하면 최신 정보를 찾거나 정확히 계산할 수 있습니다. 어떤 도구를 쓸지는 모델이 상황을 보고 고릅니다.",
        "example": "내일 날씨를 물으면 AI가 날씨 서비스를 조회한 뒤 답합니다.",
        "picture": {
          "type": "pieces",
          "whole": "모델에 연결하는 도구의 예",
          "parts": [
            "웹 검색",
            "계산기",
            "달력",
            "파일 읽기",
            "코드 실행"
          ],
          "caption": "연결된 도구만 쓸 수 있습니다"
        }
      },
      {
        "id": "ai-agent",
        "term": "에이전트",
        "full": "AI Agent",
        "reading": "",
        "aliases": [
          "AI 에이전트",
          "인공지능 에이전트",
          "에이전틱 AI",
          "AI 비서"
        ],
        "oneLine": "목표를 받으면 여러 단계를 스스로 이어 가는 AI.",
        "explain": "한 번 답하고 끝나는 챗봇과 달리, 할 일을 정하고 도구를 쓰고 결과를 확인하는 과정을 반복합니다. 사람이 단계마다 지시하지 않아도 일이 이어집니다. 대신 중요한 결과는 사람이 확인해야 합니다.",
        "example": "'회의 자료를 정리해 줘'라고 하면 파일을 찾고, 읽고, 요약본까지 만듭니다.",
        "picture": {
          "type": "cycle",
          "steps": [
            {
              "icon": "idea",
              "label": "할 일 정하기"
            },
            {
              "icon": "tool",
              "label": "도구 쓰기"
            },
            {
              "icon": "eye",
              "label": "결과 확인"
            }
          ],
          "caption": "목표를 이루거나 멈출 때까지 되풀이합니다"
        }
      },
      {
        "id": "mcp",
        "term": "MCP",
        "full": "Model Context Protocol",
        "reading": "엠씨피",
        "aliases": [
          "모델 컨텍스트 프로토콜",
          "모델 맥락 프로토콜",
          "MCP 서버",
          "엠시피"
        ],
        "oneLine": "AI 앱과 외부 도구를 연결하는 공통 약속.",
        "explain": "AI 앱이 파일, 달력, 업무 도구 등과 정보를 주고받는 방식을 정해 둔 공개 규격입니다. 규격이 같으면 한 번 만든 연결을 여러 AI 앱에서 다시 쓸 수 있습니다. 기기마다 다르던 충전 단자를 통일한 것과 비슷합니다.",
        "example": "일정 앱이 MCP를 지원하면, MCP를 쓰는 AI 앱에서 일정을 불러올 수 있습니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "puzzle",
            "title": "공통 약속 없이",
            "points": [
              "연결법이 제각각",
              "앱마다 새로 개발"
            ]
          },
          "right": {
            "icon": "plug",
            "title": "MCP로 연결",
            "points": [
              "연결법이 하나",
              "여러 앱에서 재사용"
            ]
          }
        }
      }
    ],
    "facts": [
      {
        "id": "f-d06-1",
        "title": "모델은 도구를 직접 실행하지 않습니다",
        "explain": "모델이 하는 일은 '이 도구를 이렇게 써 달라'는 요청을 글로 적는 것입니다. 실제 실행은 모델을 둘러싼 프로그램이 맡고, 결과를 다시 모델에게 보여 줍니다. 그래서 프로그램이 중간에서 위험한 요청을 막을 수 있습니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "model",
              "label": "모델이 요청"
            },
            {
              "icon": "gear",
              "label": "프로그램이 실행"
            },
            {
              "icon": "text",
              "label": "결과를 전달"
            },
            {
              "icon": "chat",
              "label": "모델이 답변"
            }
          ]
        }
      },
      {
        "id": "f-d06-2",
        "title": "문서 속 글이 AI에게 명령처럼 작용할 수 있습니다",
        "explain": "모델에게는 사용자의 지시도, 읽어 온 웹페이지도 모두 글입니다. 그래서 누군가 문서에 숨겨 둔 지시를 따르는 일이 생길 수 있습니다. 이를 프롬프트 인젝션이라고 하며, 출처를 모르는 자료를 맡길 때 조심해야 합니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "mail",
              "label": "지시가 숨은 메일"
            },
            {
              "icon": "agent",
              "label": "AI가 읽음"
            },
            {
              "icon": "warning",
              "label": "엉뚱한 행동"
            }
          ],
          "caption": "읽을거리와 지시를 혼동할 수 있습니다"
        }
      },
      {
        "id": "f-d06-3",
        "title": "자료를 찾아 줘도 AI는 틀릴 수 있습니다",
        "explain": "찾아온 자료가 낡았거나 질문과 맞지 않으면 답도 어긋나기 쉽습니다. 좋은 자료를 받고도 잘못 읽는 경우가 있습니다. 그래서 답에 붙은 출처를 눌러 원문을 확인하는 습관이 필요합니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "check",
            "title": "알맞은 자료",
            "points": [
              "근거 있는 답",
              "그래도 원문 확인"
            ]
          },
          "right": {
            "icon": "cross",
            "title": "엉뚱한 자료",
            "points": [
              "그럴듯한 오답",
              "출처를 봐야 발견"
            ]
          }
        }
      },
      {
        "id": "f-d06-4",
        "title": "맡긴 일의 단계가 많을수록 실수가 쌓이기 쉽습니다",
        "explain": "에이전트는 앞 단계의 결과를 바탕으로 다음 일을 합니다. 처음의 작은 오해를 바로잡지 못하면 뒤의 작업도 함께 어긋납니다. 긴 일은 중간에 확인하는 지점을 두면 더 안전합니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "question",
              "label": "처음의 오해"
            },
            {
              "icon": "layers",
              "label": "그 위에 작업"
            },
            {
              "icon": "warning",
              "label": "커진 오류"
            }
          ],
          "caption": "중간에 확인하면 일찍 고칠 수 있습니다"
        }
      },
      {
        "id": "f-d06-5",
        "title": "AI에게 권한을 적게 줄수록 사고 범위가 작아집니다",
        "explain": "AI가 실수하거나 속더라도 허락받지 않은 곳은 건드리기 어렵습니다. 그래서 일에 필요한 파일과 기능만 열어 주는 것이 기본 원칙입니다. 삭제나 결제처럼 되돌리기 힘든 일은 사람의 승인을 거치게 합니다.",
        "picture": {
          "type": "nest",
          "layers": [
            "컴퓨터 전체",
            "작업 폴더",
            "필요한 파일"
          ],
          "caption": "전체 대신 가장 안쪽만 열어 줍니다"
        }
      }
    ]
  },
  {
    "id": "d07",
    "theme": "개발자들의 도구 상자",
    "terms": [
      {
        "id": "open-source",
        "term": "오픈소스",
        "full": "Open Source",
        "reading": "",
        "aliases": [
          "공개 소프트웨어",
          "오픈 소스 소프트웨어",
          "OSS"
        ],
        "oneLine": "프로그램의 설계도인 코드를 공개해 누구나 쓰고 고치게 한 것.",
        "explain": "요리법을 공개해 누구나 만들어 보고 고쳐서 나누게 하는 것과 같습니다. 정해진 조건을 지키면 자유롭게 쓸 수 있습니다. AI를 만드는 도구 중에도 오픈소스가 많아 기술이 널리 퍼졌습니다.",
        "example": "누군가 공개한 무료 프로그램을 다른 나라 사람이 고쳐서 다시 나눕니다.",
        "picture": {
          "type": "cycle",
          "steps": [
            {
              "icon": "globe",
              "label": "코드 공개"
            },
            {
              "icon": "users",
              "label": "여럿이 사용"
            },
            {
              "icon": "tool",
              "label": "고치고 보태기"
            }
          ],
          "caption": "고친 내용을 다시 공개하면 함께 나아집니다"
        }
      },
      {
        "id": "repository",
        "term": "저장소(리포지토리)",
        "full": "Repository",
        "reading": "",
        "aliases": [
          "저장소",
          "리포지토리",
          "레포",
          "repo",
          "깃 저장소"
        ],
        "oneLine": "프로젝트의 파일과 바뀐 기록을 함께 모아 두는 곳.",
        "explain": "그냥 폴더와 달리 누가 언제 무엇을 바꿨는지가 남습니다. 그래서 예전 상태로 되돌리거나 여럿이 함께 일하기 좋습니다. 코딩을 돕는 AI도 저장소의 파일을 읽고 작업합니다.",
        "example": "보고서의 모든 수정본이 날짜와 이유까지 적혀 보관된 서류함과 같습니다.",
        "picture": {
          "type": "pieces",
          "whole": "저장소에 담기는 것",
          "parts": [
            "코드",
            "설명서",
            "설정 파일",
            "변경 기록"
          ]
        }
      },
      {
        "id": "library",
        "term": "라이브러리",
        "full": "Library",
        "reading": "",
        "aliases": [
          "코드 라이브러리",
          "프로그램 라이브러리",
          "코드 묶음"
        ],
        "oneLine": "자주 쓰는 기능을 미리 만들어 둔 코드 묶음.",
        "explain": "요리할 때 시판 소스를 가져다 쓰는 것과 비슷합니다. 필요한 기능을 직접 만들지 않고 불러서 씁니다. AI 개발자도 복잡한 계산은 잘 만들어진 라이브러리에 맡기는 경우가 많습니다.",
        "example": "달력 기능을 새로 만들지 않고 달력 라이브러리를 가져와 앱에 넣습니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "code",
              "label": "내 코드"
            },
            {
              "icon": "book",
              "label": "라이브러리 불러 쓰기"
            },
            {
              "icon": "check",
              "label": "기능 완성"
            }
          ],
          "caption": "필요할 때 내가 불러서 씁니다"
        }
      },
      {
        "id": "framework",
        "term": "프레임워크",
        "full": "Framework",
        "reading": "",
        "aliases": [
          "개발 프레임워크",
          "개발 뼈대",
          "소프트웨어 틀"
        ],
        "oneLine": "프로그램의 뼈대와 규칙을 미리 갖춰 둔 틀.",
        "explain": "골조가 세워진 집에 벽지와 가구를 채우는 것과 비슷합니다. 전체 흐름은 틀이 정하고, 개발자는 정해진 자리에 내용을 채웁니다. AI 에이전트를 만드는 데 쓰는 프레임워크도 있습니다.",
        "example": "쇼핑몰을 만들 때 웹 프레임워크로 시작하면 기본 구조가 갖춰져 있습니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "tool",
            "title": "라이브러리",
            "points": [
              "골라 쓰는 도구",
              "흐름은 내가 정함"
            ]
          },
          "right": {
            "icon": "building",
            "title": "프레임워크",
            "points": [
              "채워 넣는 뼈대",
              "흐름은 틀이 정함"
            ]
          }
        }
      },
      {
        "id": "ide",
        "term": "IDE",
        "full": "Integrated Development Environment",
        "reading": "아이디이",
        "aliases": [
          "통합 개발 환경",
          "코드 편집기",
          "개발 환경"
        ],
        "oneLine": "코드 쓰기, 실행, 오류 찾기를 한곳에서 하는 프로그램.",
        "explain": "조리대, 불, 칼이 한자리에 있는 주방과 같습니다. 여러 프로그램을 오가지 않고 개발할 수 있습니다. 요즘은 AI가 다음 코드를 제안하거나 오류를 설명해 주는 IDE도 많습니다.",
        "example": "글쓰기 프로그램이 맞춤법을 표시하듯 IDE는 코드의 오류를 표시합니다.",
        "picture": {
          "type": "pieces",
          "whole": "IDE에 모여 있는 기능",
          "parts": [
            "코드 편집",
            "실행",
            "오류 찾기",
            "파일 관리"
          ]
        }
      }
    ],
    "facts": [
      {
        "id": "f-d07-1",
        "title": "오픈소스에도 지켜야 할 사용 조건이 있습니다",
        "explain": "공개된 코드에도 대개 저작권이 있고, 라이선스라는 사용 약속이 함께 붙습니다. 만든 이를 밝히라는 조건도 있고, 고친 코드를 배포할 때 똑같이 공개하라는 조건도 있습니다. 쓰기 전에 라이선스를 확인해야 합니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "search",
              "label": "코드 발견"
            },
            {
              "icon": "text",
              "label": "라이선스 확인"
            },
            {
              "icon": "check",
              "label": "조건 지켜 사용"
            }
          ]
        }
      },
      {
        "id": "f-d07-2",
        "title": "내려받을 수 있는 AI가 모두 오픈소스는 아닙니다",
        "explain": "완성된 모델 파일만 공개하고 학습에 쓴 자료나 과정은 밝히지 않는 경우가 많습니다. 쓰임새를 제한하는 조건이 붙기도 합니다. 그래서 모델 속 숫자(웨이트)를 공개했다는 뜻으로 '오픈 웨이트'라고 따로 부르기도 합니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "download",
            "title": "오픈 웨이트",
            "points": [
              "모델 파일 공개",
              "학습 자료는 대개 비공개"
            ]
          },
          "right": {
            "icon": "globe",
            "title": "오픈소스",
            "points": [
              "만드는 코드도 공개",
              "자유롭게 고쳐 쓰기"
            ]
          },
          "caption": "무엇까지 공개했는지 살펴봐야 합니다"
        }
      },
      {
        "id": "f-d07-3",
        "title": "작은 부품 하나의 결함이 많은 앱에 번질 수 있습니다",
        "explain": "요즘 프로그램은 남이 만든 코드 부품을 많이 가져다 씁니다. 그 부품이 또 다른 부품을 쓰기도 합니다. 그래서 널리 쓰이는 부품에 보안 문제가 생기면 여러 앱이 함께 업데이트해야 합니다.",
        "picture": {
          "type": "nest",
          "layers": [
            "내가 쓰는 앱",
            "가져온 부품",
            "부품 속 부품"
          ],
          "caption": "맨 안쪽의 결함이 바깥까지 영향을 줍니다"
        }
      },
      {
        "id": "f-d07-4",
        "title": "AI는 세상에 없는 라이브러리를 권하기도 합니다",
        "explain": "AI는 그럴듯한 이름을 지어낼 수 있습니다. 누군가 그 이름으로 나쁜 프로그램을 올려 두면, 믿고 설치한 사람이 피해를 볼 수 있습니다. 설치하기 전에 진짜 있는 것인지, 누가 만들었는지 확인해야 합니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "agent",
              "label": "AI의 추천"
            },
            {
              "icon": "search",
              "label": "진짜인지 확인"
            },
            {
              "icon": "shield",
              "label": "안전하면 설치"
            }
          ]
        }
      },
      {
        "id": "f-d07-5",
        "title": "저장소에 올린 비밀번호는 지워도 기록에 남습니다",
        "explain": "저장소는 예전 상태까지 보관하므로, 파일에서 지워도 과거 기록에서 찾을 수 있습니다. 공개 저장소라면 이미 누군가 보았을 수도 있습니다. 그래서 지우는 데 그치지 말고 비밀번호를 새로 바꿔야 합니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "upload",
              "label": "실수로 올림"
            },
            {
              "icon": "cross",
              "label": "파일에서 삭제"
            },
            {
              "icon": "history",
              "label": "과거 기록엔 남음"
            },
            {
              "icon": "key",
              "label": "비밀번호 교체"
            }
          ]
        }
      }
    ]
  },
  {
    "id": "d08",
    "theme": "모델 고르기",
    "terms": [
      {
        "id": "multimodal",
        "term": "멀티모달",
        "full": "Multimodal",
        "reading": "",
        "aliases": [
          "멀티모달 AI",
          "다중 양식",
          "복합 양식"
        ],
        "oneLine": "글, 이미지, 소리 등 여러 형식을 함께 다루는 성질.",
        "explain": "글만 다루는 모델과 달리 사진을 보고 설명하거나 음성을 듣고 답할 수 있습니다. 다만 모델마다 다루는 형식이 다릅니다. 사진을 읽을 수 있어도 사진을 만들지는 못하는 모델도 있습니다.",
        "example": "냉장고 사진을 보여 주고 만들 수 있는 요리를 물어봅니다.",
        "picture": {
          "type": "pieces",
          "whole": "AI가 다루는 정보의 형식",
          "parts": [
            "글",
            "이미지",
            "소리",
            "영상"
          ],
          "caption": "둘 이상을 다루면 멀티모달입니다"
        }
      },
      {
        "id": "open-weights",
        "term": "오픈 웨이트",
        "full": "Open Weights",
        "reading": "",
        "aliases": [
          "공개 가중치",
          "오픈웨이트",
          "오픈 모델",
          "Open Weight"
        ],
        "oneLine": "학습을 마친 모델의 가중치를 내려받게 공개한 것.",
        "explain": "가중치는 모델이 학습하며 얻은 수많은 숫자로, 모델의 본체에 해당합니다. 이것이 공개되면 모델을 내려받아 자기 장비에서 돌리거나 고쳐 쓸 수 있습니다. 단, 사용 조건은 모델마다 다릅니다.",
        "example": "회사가 공개 모델을 내려받아 사내 서버에 설치해 씁니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "download",
            "title": "오픈 웨이트",
            "points": [
              "파일을 내려받는다",
              "내 장비에서 실행"
            ]
          },
          "right": {
            "icon": "lock",
            "title": "비공개 모델",
            "points": [
              "파일은 비공개",
              "서비스로 접속"
            ]
          }
        }
      },
      {
        "id": "quantization",
        "term": "양자화",
        "full": "Quantization",
        "reading": "",
        "aliases": [
          "퀀타이제이션",
          "모델 양자화",
          "퀀타이즈"
        ],
        "oneLine": "모델 속 숫자를 덜 정밀하게 적어 크기를 줄이는 기술.",
        "explain": "모델은 수많은 숫자로 이루어져 있습니다. 각 숫자를 더 짧게 적으면 필요한 메모리가 줄어 작은 기기에서도 돌리기 쉬워집니다. 대신 너무 많이 줄이면 답변 품질이 떨어질 수 있습니다.",
        "example": "사진의 용량을 줄이면 가벼워지지만 조금 흐려질 수 있는 것과 비슷합니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "ruler",
            "title": "원래 모델",
            "points": [
              "예: 3.14159",
              "정밀하고 무겁다"
            ]
          },
          "right": {
            "icon": "scissors",
            "title": "양자화 모델",
            "points": [
              "예: 3.1",
              "덜 정밀하고 가볍다"
            ]
          },
          "caption": "숫자를 짧게 적어 크기를 줄입니다"
        }
      },
      {
        "id": "benchmark",
        "term": "벤치마크",
        "full": "Benchmark",
        "reading": "",
        "aliases": [
          "성능 시험",
          "성능 평가",
          "모델 평가",
          "벤치마크 점수"
        ],
        "oneLine": "여러 모델에게 같은 문제를 풀게 해 비교하는 시험.",
        "explain": "수학, 코딩, 독해처럼 분야별 문제 묶음을 정해 두고 점수를 매깁니다. 같은 문제로 재기 때문에 모델을 비교하는 출발점이 됩니다. 다만 시험이 재는 능력만 알려 줍니다.",
        "example": "모든 학생이 같은 시험지를 풀고 점수를 비교하는 것과 같습니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "list",
              "label": "같은 문제"
            },
            {
              "icon": "model",
              "label": "모델마다 풀기"
            },
            {
              "icon": "calc",
              "label": "채점"
            },
            {
              "icon": "chart",
              "label": "점수 비교"
            }
          ]
        }
      },
      {
        "id": "on-device-ai",
        "term": "온디바이스 AI",
        "full": "On-Device AI",
        "reading": "온디바이스 에이아이",
        "aliases": [
          "온디바이스",
          "기기 내 AI",
          "로컬 AI",
          "엣지 AI"
        ],
        "oneLine": "멀리 있는 서버 대신 내 기기에서 직접 도는 AI.",
        "explain": "휴대폰이나 노트북 안에 있는 모델이 계산합니다. 기기 안에서만 처리하면 인터넷이 없어도 쓸 수 있고, 입력한 내용을 밖으로 보낼 필요가 없습니다. 대신 기기 성능 때문에 주로 작은 모델을 씁니다.",
        "example": "번역 모델을 미리 받아 두면 비행기 모드에서도 사진 속 글자를 번역할 수 있습니다.",
        "picture": {
          "type": "nest",
          "layers": [
            "내 휴대폰",
            "저장 공간",
            "AI 모델"
          ],
          "caption": "모델이 기기 안에 들어 있습니다"
        }
      }
    ],
    "facts": [
      {
        "id": "f-d08-1",
        "title": "가장 큰 모델이 늘 좋은 선택은 아닙니다",
        "explain": "큰 모델은 어려운 문제에 강한 편이지만 계산이 많아 느리고 비용이 더 드는 경향이 있습니다. 짧은 요약이나 분류 같은 일은 작은 모델로 충분할 때가 많습니다. 일의 난이도에 맞춰 고르는 것이 효율적입니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "building",
            "title": "큰 모델",
            "points": [
              "어려운 문제에 유리",
              "느리고 비싼 편"
            ]
          },
          "right": {
            "icon": "bolt",
            "title": "작은 모델",
            "points": [
              "간단한 일에 충분",
              "빠르고 저렴한 편"
            ]
          }
        }
      },
      {
        "id": "f-d08-2",
        "title": "시험 문제를 미리 본 모델은 점수가 부풀 수 있습니다",
        "explain": "공개된 시험 문제는 인터넷에 퍼져 학습 자료에 섞이기도 합니다. 그러면 모델이 실력으로 푼 것인지 답을 기억한 것인지 구분하기 어렵습니다. 그래서 문제를 공개하지 않거나 새로 바꾸는 시험도 있습니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "globe",
              "label": "공개된 문제"
            },
            {
              "icon": "book",
              "label": "학습 자료에 섞임"
            },
            {
              "icon": "trending",
              "label": "부풀려진 점수"
            }
          ],
          "caption": "기출문제를 외운 학생과 비슷합니다"
        }
      },
      {
        "id": "f-d08-3",
        "title": "예전 모델은 예고 뒤에 서비스가 끝나기도 합니다",
        "explain": "AI 회사는 새 모델을 내놓으면서 오래된 모델의 제공을 끝내곤 합니다. 보통 미리 날짜를 알려 주지만, 그 모델에 맞춰 둔 앱이나 질문 방식은 다시 손봐야 합니다. 오래 쓸 일이라면 지원 기간도 함께 확인합니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "rocket",
              "label": "새 모델 출시"
            },
            {
              "icon": "clock",
              "label": "예전 모델 종료 예고"
            },
            {
              "icon": "repeat",
              "label": "새 모델로 옮기기"
            }
          ],
          "caption": "지원 기간도 모델을 고르는 기준입니다"
        }
      },
      {
        "id": "f-d08-4",
        "title": "AI 모델은 실행될 때 메모리에 올라갑니다",
        "explain": "저장된 모델은 메모리에 올려야 빠르게 계산할 수 있습니다. 메모리가 모자라면 아주 느려지거나 실행되지 않습니다. 그래서 내 컴퓨터에서 돌릴 모델을 고를 때는 저장 공간뿐 아니라 메모리 크기도 봐야 합니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "folder",
              "label": "저장된 모델"
            },
            {
              "icon": "memory",
              "label": "메모리에 올리기"
            },
            {
              "icon": "chip",
              "label": "칩이 계산"
            }
          ],
          "caption": "책장에서 책을 꺼내 책상에 펴는 셈입니다"
        }
      },
      {
        "id": "f-d08-5",
        "title": "순위표 1등이 내 일에도 1등인 것은 아닙니다",
        "explain": "순위표는 정해진 문제의 점수나 많은 사람의 평가를 모은 결과입니다. 내가 쓰는 언어, 문서, 말투와는 조건이 다를 수 있습니다. 실제로 할 일 몇 가지를 여러 모델에 똑같이 시켜 보면 나에게 맞는 모델을 찾기 쉽습니다.",
        "picture": {
          "type": "cycle",
          "steps": [
            {
              "icon": "list",
              "label": "내 일감 고르기"
            },
            {
              "icon": "shuffle",
              "label": "여러 모델에 맡김"
            },
            {
              "icon": "scale",
              "label": "결과 비교"
            }
          ],
          "caption": "새 모델이 나오면 다시 비교합니다"
        }
      }
    ]
  },
  {
    "id": "d09",
    "theme": "안전하게 쓰기",
    "terms": [
      {
        "id": "prompt-injection",
        "term": "프롬프트 인젝션",
        "full": "Prompt Injection",
        "reading": "",
        "aliases": [
          "프롬프트 주입",
          "간접 프롬프트 주입",
          "숨은 지시 공격"
        ],
        "oneLine": "AI가 읽는 글에 지시를 끼워 넣어 엉뚱하게 움직이게 하는 공격.",
        "explain": "AI는 읽은 글 속의 문장을 따라야 할 지시로 착각할 수 있습니다. 공격자는 채팅창에 직접 적기도 하고, 메일이나 웹페이지에 몰래 숨겨 두기도 합니다. AI가 메일 발송이나 파일 삭제까지 할 수 있으면 피해가 더 커집니다.",
        "example": "메일 요약을 맡겼는데 메일 속 숨은 문장이 AI에게 다른 일을 시키는 경우입니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "text",
              "label": "끼워 넣은 지시"
            },
            {
              "icon": "agent",
              "label": "AI가 읽음"
            },
            {
              "icon": "warning",
              "label": "엉뚱한 행동"
            }
          ],
          "caption": "읽을거리가 명령으로 둔갑합니다"
        }
      },
      {
        "id": "bias",
        "term": "편향",
        "full": "Bias",
        "reading": "",
        "aliases": [
          "AI 편향",
          "바이어스",
          "데이터 편향",
          "치우침"
        ],
        "oneLine": "AI의 답이 한쪽으로 치우치는 현상.",
        "explain": "AI는 사람이 남긴 자료에서 배우므로 그 속의 고정관념도 함께 배울 수 있습니다. 그 결과 특정 성별, 나이, 지역에 불리한 답이 나오기도 합니다. 채용이나 심사처럼 사람을 평가하는 일에서는 특히 조심해야 합니다.",
        "example": "의사를 그려 달라고 했더니 늘 남성만 그려 주는 것이 편향의 예입니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "folder",
              "label": "과거 채용 기록"
            },
            {
              "icon": "users",
              "label": "한쪽 위주로 뽑음"
            },
            {
              "icon": "model",
              "label": "AI도 같은 추천"
            }
          ],
          "caption": "자료의 치우침을 그대로 따라 배웁니다"
        }
      },
      {
        "id": "knowledge-cutoff",
        "term": "지식 컷오프",
        "full": "Knowledge Cutoff",
        "reading": "",
        "aliases": [
          "지식 기준일",
          "학습 마감일",
          "학습 데이터 기준일"
        ],
        "oneLine": "AI 모델이 배운 자료가 끝나는 시점.",
        "explain": "모델은 정해진 시점까지 모은 자료로 학습합니다. 그 뒤에 생긴 일은 검색을 하거나 자료를 받지 않으면 알기 어렵습니다. 최신 소식을 물을 때는 검색 기능을 함께 쓰는 것이 안전합니다.",
        "example": "작년에 인쇄한 여행 책에 올해 새로 연 식당이 없는 것과 같습니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "book",
            "title": "컷오프 이전",
            "points": [
              "학습 자료에 담김",
              "바로 답할 수 있음"
            ]
          },
          "right": {
            "icon": "search",
            "title": "컷오프 이후",
            "points": [
              "학습 자료에 없음",
              "검색이 필요함"
            ]
          },
          "caption": "이전 일이라도 모두 아는 것은 아닙니다"
        }
      },
      {
        "id": "guardrails",
        "term": "가드레일",
        "full": "Guardrails",
        "reading": "",
        "aliases": [
          "AI 안전장치",
          "안전 필터",
          "보호 장치"
        ],
        "oneLine": "AI가 위험한 답이나 행동을 하지 않게 막는 장치.",
        "explain": "도로의 난간처럼 AI가 정해진 범위를 벗어나지 않게 돕습니다. 위험한 요청을 거르거나, 답을 내보내기 전에 검사하는 방식 등이 있습니다. 모든 문제를 막지는 못하므로 사람의 확인도 필요합니다.",
        "example": "위험한 물건을 만드는 법을 물으면 AI가 답을 거절하는 것이 한 예입니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "user",
              "label": "사용자 요청"
            },
            {
              "icon": "filter",
              "label": "요청 검사"
            },
            {
              "icon": "model",
              "label": "답 만들기"
            },
            {
              "icon": "shield",
              "label": "답 검사"
            }
          ],
          "caption": "들어올 때와 나갈 때 살펴봅니다"
        }
      },
      {
        "id": "privacy",
        "term": "개인정보 보호",
        "full": "Privacy Protection",
        "reading": "",
        "aliases": [
          "프라이버시",
          "개인 정보",
          "사생활 보호"
        ],
        "oneLine": "누구인지 알 수 있는 정보를 함부로 넘기지 않게 지키는 일.",
        "explain": "AI 서비스에 적은 내용은 보통 그 회사의 서버로 전송됩니다. 서비스와 설정에 따라 저장되거나 학습에 쓰일 수도 있습니다. 민감한 정보는 넣기 전에 지우고, 데이터 설정을 확인하는 것이 좋습니다.",
        "example": "계약서 요약을 맡기기 전에 이름과 계좌번호를 가리는 것입니다.",
        "picture": {
          "type": "pieces",
          "whole": "AI에 넣기 전에 가릴 정보",
          "parts": [
            "이름",
            "주소",
            "전화번호",
            "계좌번호",
            "비밀번호",
            "건강 정보"
          ]
        }
      }
    ],
    "facts": [
      {
        "id": "f-d09-1",
        "title": "자신 있는 말투가 정확하다는 증거는 아닙니다",
        "explain": "AI는 틀린 내용도 맞는 내용과 똑같이 매끄러운 문장으로 쓸 수 있습니다. 그래서 말투만 보고는 옳고 그름을 가리기 어렵습니다. 건강, 법률, 돈에 관한 답은 믿을 만한 원문에서 다시 확인해야 합니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "chat",
              "label": "매끄러운 답"
            },
            {
              "icon": "search",
              "label": "원문에서 확인"
            },
            {
              "icon": "check",
              "label": "확인된 것만 사용"
            }
          ]
        }
      },
      {
        "id": "f-d09-2",
        "title": "AI와 나눈 대화는 서버에 남을 수 있습니다",
        "explain": "챗봇에 입력한 글은 서비스 회사의 서버로 전송됩니다. 서비스에 따라 일정 기간 보관되거나 품질을 높이는 데 쓰이기도 합니다. 설정과 약관에서 보관과 활용 여부를 확인하고, 민감한 내용은 넣지 않는 것이 안전합니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "chat",
              "label": "내가 입력한 글"
            },
            {
              "icon": "server",
              "label": "회사 서버로 전송"
            },
            {
              "icon": "database",
              "label": "보관될 수 있음"
            },
            {
              "icon": "gear",
              "label": "설정에서 확인"
            }
          ]
        }
      },
      {
        "id": "f-d09-3",
        "title": "이름을 지워도 누구인지 드러날 수 있습니다",
        "explain": "직장, 나이, 동네 같은 정보는 하나씩 보면 평범합니다. 하지만 여러 개를 합치면 한 사람으로 좁혀질 수 있습니다. AI에 글을 넣을 때는 이름뿐 아니라 이런 단서도 함께 줄여야 합니다.",
        "picture": {
          "type": "pieces",
          "whole": "합치면 드러나는 한 사람",
          "parts": [
            "직장",
            "직책",
            "나이",
            "동네",
            "가족 관계"
          ]
        }
      },
      {
        "id": "f-d09-4",
        "title": "AI로 가족의 목소리도 흉내 낼 수 있습니다",
        "explain": "녹음된 목소리가 있으면 AI로 비슷한 목소리를 만들 수 있습니다. 그래서 익숙한 목소리만으로는 본인이라고 믿기 어렵습니다. 급히 돈을 요구하면 전화를 끊고 원래 알던 번호로 다시 확인해야 합니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "mic",
              "label": "녹음된 목소리"
            },
            {
              "icon": "model",
              "label": "AI가 흉내 냄"
            },
            {
              "icon": "phone",
              "label": "가족인 척 전화"
            },
            {
              "icon": "check",
              "label": "아는 번호로 확인"
            }
          ]
        }
      },
      {
        "id": "f-d09-5",
        "title": "자료가 많다고 공정한 AI가 되지는 않습니다",
        "explain": "한쪽에 쏠린 자료는 양을 늘려도 여전히 쏠려 있을 수 있습니다. 한 동네에서만 설문을 많이 받는다고 전국의 의견이 되지 않는 것과 같습니다. 양만큼이나 누구의 자료가 빠졌는지가 중요합니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "database",
            "title": "많기만 한 자료",
            "points": [
              "한쪽에 쏠림",
              "빠진 사람이 있음"
            ]
          },
          "right": {
            "icon": "users",
            "title": "고른 자료",
            "points": [
              "여러 집단을 담음",
              "빠진 곳을 점검함"
            ]
          }
        }
      }
    ]
  },
  {
    "id": "d10",
    "theme": "서비스와 비용",
    "terms": [
      {
        "id": "chatbot",
        "term": "챗봇",
        "full": "Chatbot",
        "reading": "",
        "aliases": [
          "대화형 AI",
          "채팅 로봇",
          "AI 챗봇"
        ],
        "oneLine": "사람과 대화하듯 글이나 말을 주고받는 프로그램.",
        "explain": "예전 챗봇은 미리 정해 둔 답을 고르는 방식이 많았습니다. 요즘 AI 챗봇은 언어 모델을 써서 그때그때 답을 만듭니다. 모델이 엔진이라면 챗봇은 우리가 직접 타는 자동차에 가깝습니다.",
        "example": "쇼핑몰 상담창에서 배송 일정을 물으면 자동으로 답해 주는 것이 챗봇입니다.",
        "picture": {
          "type": "cycle",
          "steps": [
            {
              "icon": "user",
              "label": "질문하기"
            },
            {
              "icon": "chat",
              "label": "챗봇이 답하기"
            },
            {
              "icon": "eye",
              "label": "답을 읽기"
            }
          ],
          "caption": "대화를 이어 가며 답을 다듬습니다"
        }
      },
      {
        "id": "copilot",
        "term": "코파일럿",
        "full": "Copilot",
        "reading": "",
        "aliases": [
          "AI 비서",
          "AI 보조",
          "부조종사",
          "AI 어시스턴트"
        ],
        "oneLine": "사람이 일하는 곳에서 옆자리 동료처럼 돕는 AI.",
        "explain": "원래 비행기의 부조종사를 뜻하는 말입니다. 문서나 코드를 쓰는 화면 안에서 AI가 초안과 수정안을 제안하고, 결정은 사람이 합니다. 여러 회사가 제품 이름으로도 씁니다.",
        "example": "메일을 쓰는 중에 AI가 다음 문장을 제안하면 골라서 넣는 식입니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "pen",
              "label": "사람이 작업"
            },
            {
              "icon": "spark",
              "label": "AI가 제안"
            },
            {
              "icon": "check",
              "label": "사람이 결정"
            }
          ]
        }
      },
      {
        "id": "streaming",
        "term": "스트리밍",
        "full": "Streaming",
        "reading": "",
        "aliases": [
          "실시간 출력",
          "스트림",
          "응답 스트리밍"
        ],
        "oneLine": "답이 다 완성되기 전에 만들어지는 대로 보여 주는 방식.",
        "explain": "언어 모델은 보통 답을 앞에서부터 조금씩 만듭니다. 스트리밍은 만들어진 부분을 바로 화면에 보내 줍니다. 전체를 만드는 시간은 비슷해도 읽기를 빨리 시작할 수 있어 덜 답답합니다.",
        "example": "챗봇의 답이 타자를 치듯 조금씩 나타나는 것이 스트리밍입니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "text",
            "title": "스트리밍",
            "points": [
              "만드는 대로 표시",
              "바로 읽기 시작"
            ]
          },
          "right": {
            "icon": "clock",
            "title": "한꺼번에 받기",
            "points": [
              "다 만든 뒤 표시",
              "끝까지 기다림"
            ]
          }
        }
      },
      {
        "id": "latency",
        "term": "지연 시간(레이턴시)",
        "full": "Latency",
        "reading": "",
        "aliases": [
          "레이턴시",
          "지연 시간",
          "응답 시간",
          "응답 속도"
        ],
        "oneLine": "요청을 보낸 뒤 답이 돌아올 때까지 기다리는 시간.",
        "explain": "AI 서비스에서는 첫 글자가 나올 때까지의 시간을 따로 재기도 합니다. 질문이 길거나 모델이 크거나 이용자가 몰리면 길어질 수 있습니다. 음성 대화처럼 바로 답해야 하는 일에서 특히 중요합니다.",
        "example": "식당에서 주문한 뒤 음식이 나올 때까지 기다리는 시간과 비슷합니다.",
        "picture": {
          "type": "pieces",
          "whole": "답을 기다리는 시간",
          "parts": [
            "질문 전송",
            "순서 대기",
            "모델 계산",
            "답 도착"
          ],
          "caption": "여러 구간의 시간이 더해집니다"
        }
      },
      {
        "id": "rate-limit",
        "term": "레이트 리밋",
        "full": "Rate Limit",
        "reading": "",
        "aliases": [
          "사용량 제한",
          "요청 한도",
          "속도 제한",
          "호출 제한"
        ],
        "oneLine": "정해진 시간 동안 보낼 수 있는 요청의 최대량.",
        "explain": "AI를 돌리는 서버의 계산 능력에는 한계가 있습니다. 한 사람이 너무 많이 쓰지 못하게 한도를 두면 여럿이 안정적으로 쓸 수 있습니다. 한도에 닿으면 대개 시간이 지난 뒤 다시 쓸 수 있습니다.",
        "example": "챗봇에 짧은 시간 동안 질문을 너무 많이 보내면 잠시 기다리라고 하는 것입니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "upload",
              "label": "요청이 많아짐"
            },
            {
              "icon": "gauge",
              "label": "한도에 닿음"
            },
            {
              "icon": "clock",
              "label": "잠시 기다림"
            },
            {
              "icon": "check",
              "label": "다시 사용"
            }
          ]
        }
      }
    ],
    "facts": [
      {
        "id": "f-d10-1",
        "title": "대화가 길어지면 짧은 질문도 처리할 글이 늘어납니다",
        "explain": "챗봇은 보통 새 질문을 받을 때마다 앞선 대화도 함께 모델에 넣습니다. 그래서 짧은 질문이라도 대화가 길면 시간과 비용이 더 들 수 있습니다. 주제가 바뀌면 새 대화를 여는 것이 좋습니다.",
        "picture": {
          "type": "cycle",
          "steps": [
            {
              "icon": "question",
              "label": "새 질문"
            },
            {
              "icon": "layers",
              "label": "앞 대화와 합침"
            },
            {
              "icon": "model",
              "label": "함께 읽고 답함"
            },
            {
              "icon": "history",
              "label": "대화가 길어짐"
            }
          ]
        }
      },
      {
        "id": "f-d10-2",
        "title": "AI는 읽는 글보다 쓰는 글이 더 비싼 편입니다",
        "explain": "모델은 받은 글은 한꺼번에 처리할 수 있지만, 답은 앞에서부터 차례로 만들어야 합니다. 그래서 같은 분량이면 출력 요금이 더 높은 서비스가 많습니다. 쓴 만큼 내는 서비스라면 답을 짧게 받아 비용을 줄일 수 있습니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "book",
            "title": "읽기(입력)",
            "points": [
              "한꺼번에 처리",
              "대체로 더 저렴"
            ]
          },
          "right": {
            "icon": "pen",
            "title": "쓰기(출력)",
            "points": [
              "차례로 만들기",
              "대체로 더 비쌈"
            ]
          }
        }
      },
      {
        "id": "f-d10-3",
        "title": "챗봇 구독료와 API 요금은 보통 별개입니다",
        "explain": "구독은 사람이 앱에서 쓰는 이용권입니다. API는 프로그램이 AI를 불러 쓰는 통로이며, 흔히 쓴 양만큼 요금을 냅니다. 그래서 챗봇을 구독해도 API 요금은 따로 나올 수 있습니다.",
        "picture": {
          "type": "compare",
          "left": {
            "icon": "user",
            "title": "챗봇 구독",
            "points": [
              "사람이 앱에서 사용",
              "정기 요금"
            ]
          },
          "right": {
            "icon": "plug",
            "title": "API",
            "points": [
              "프로그램이 사용",
              "쓴 만큼 요금"
            ]
          }
        }
      },
      {
        "id": "f-d10-4",
        "title": "작은 모델로 먼저 해 보고 부족할 때만 큰 모델을 씁니다",
        "explain": "먼저 저렴한 작은 모델에 맡기고 결과를 확인합니다. 만족스럽지 않은 일만 큰 모델에 다시 맡기면 전체 비용을 줄일 수 있습니다. 대신 결과가 충분한지 확인하는 단계가 꼭 필요합니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "chip",
              "label": "작은 모델 시도"
            },
            {
              "icon": "search",
              "label": "결과 확인"
            },
            {
              "icon": "server",
              "label": "부족하면 큰 모델"
            }
          ],
          "caption": "쉬운 일은 작은 모델에서 끝납니다"
        }
      },
      {
        "id": "f-d10-5",
        "title": "학습이 끝난 AI도 답할 때마다 비용이 듭니다",
        "explain": "완성된 모델도 질문을 받을 때마다 보통 서버에서 많은 계산을 새로 합니다. 그 계산에는 장비와 전기가 필요합니다. 무료로 쓰는 서비스라도 누군가는 이 비용을 내고 있습니다.",
        "picture": {
          "type": "flow",
          "steps": [
            {
              "icon": "question",
              "label": "질문 도착"
            },
            {
              "icon": "server",
              "label": "서버가 계산"
            },
            {
              "icon": "bolt",
              "label": "전기와 장비 사용"
            },
            {
              "icon": "coin",
              "label": "비용 발생"
            }
          ]
        }
      }
    ]
  }
];
