# Fulfillment ROS 2

ROS 2 Jazzy와 Three.js로 만든 대형 물류센터 디지털 트윈입니다. 216 × 172 m 규모의 실내에서 입고 도크, 피킹 구역, 자동창고, 분류기, 포장 라인, 출고 도크를 둘러볼 수 있습니다.

[![물류센터 6개 구역의 전경과 설비 가동률을 보여 주는 관제 대시보드](docs/images/overview.jpg)](docs/images/overview.jpg)

이 문서의 이미지는 모두 앱을 직접 실행해 캡처한 시뮬레이션 화면입니다. 이미지를 클릭하면 원본 크기로 볼 수 있습니다.

| 설비 | 규모 | 화면에서 할 수 있는 일 |
| --- | --- | --- |
| 스태커 크레인 | 14대, 총 42축 | 주행·승강·포크 위치 추적, 경보 시연과 리셋 |
| 이동 로봇 | 24대, 순환로 4개 | 로봇별 이동 경로와 자세 확인, 카메라 추적 |
| 자동창고 | 9,856칸, 팔레트 7,209개 | 랙 단면 조절, 재고 검색, 점유율 확인 |
| 입출고 및 분류 | 도크 24개, 분기 컨베이어 44개 | 구역별 확대, 화물 흐름 관찰 |

## 실행 화면

<table>
  <tr>
    <td width="50%" align="center">
      <a href="docs/images/floor.jpg"><img src="docs/images/floor.jpg" alt="자동 분류기와 보관 랙 사이로 이어지는 중앙 보행 통로" width="100%"></a><br>
      중앙 통로에서 본 물류센터
    </td>
    <td width="50%" align="center">
      <a href="docs/images/amr.jpg"><img src="docs/images/amr.jpg" alt="피킹 선반을 싣고 주행하는 AMR-A04와 ROS 2 위치 토픽" width="100%"></a><br>
      AMR-A04 주행과 위치 추적
    </td>
  </tr>
  <tr>
    <td align="center">
      <a href="docs/images/crane.jpg"><img src="docs/images/crane.jpg" alt="10번 통로 단면에서 보이는 10번 크레인의 주행·승강·포크 3축 적치 동작" width="100%"></a><br>
      10번 크레인의 팔레트 적치
    </td>
    <td align="center">
      <a href="docs/images/inventory.jpg"><img src="docs/images/inventory.jpg" alt="랙에서 선택한 STK-03393의 보관 위치와 재고 수량·중량 정보" width="100%"></a><br>
      STK-03393 재고 조회
    </td>
  </tr>
  <tr>
    <td align="center">
      <a href="docs/images/sortation.jpg"><img src="docs/images/sortation.jpg" alt="자동 분류기에서 여러 방향으로 갈라지는 분기 컨베이어" width="100%"></a><br>
      자동 분류와 화물 이송
    </td>
    <td align="center">
      <a href="docs/images/docks.jpg"><img src="docs/images/docks.jpg" alt="출고 도크에 트레일러를 댄 화물 트럭들" width="100%"></a><br>
      출고 도크와 트럭
    </td>
  </tr>
</table>

## Windows에서 실행

Node.js 22.18 이상, WSL 2의 `Ubuntu-24.04`, ROS 2 Jazzy, WebGL 2를 지원하는 브라우저가 필요합니다. 웹 라이브러리와 글꼴은 저장소에 포함되어 있습니다.

1. ROS 2 환경 파일이 WSL의 `/opt/ros/jazzy/setup.bash`에 있는지 확인합니다.
2. 프로젝트 폴더에서 [Warehouse-ROS2.cmd](Warehouse-ROS2.cmd)를 실행합니다.
3. [로컬 대시보드](http://127.0.0.1:47832/)에서 **ROS 2 연결됨**을 확인하고 **센터 투어**를 누릅니다.
4. **현장 시점**에서 WASD로 이동하고 마우스로 시선을 돌립니다. H를 누르면 전체 보기로 돌아갑니다.
5. 종료하려면 [Stop-Warehouse-ROS2.cmd](Stop-Warehouse-ROS2.cmd)를 실행합니다.

처음 시작하면 크레인 10번이 경보 시연을 위해 정지해 있습니다. 빨간 **C-214** 표시를 누르고 **경보 리셋**을 선택하면 운전을 시작합니다.

## 구성과 범위

ROS 2 노드가 장비의 위치와 운전 상태를 계산하고, Node.js 게이트웨이가 브라우저에 전달합니다. 기본 ROS 도메인은 87이고 웹 서버는 로컬 호스트에서만 동작합니다.

이 프로젝트는 가상 물류센터 시뮬레이터입니다. 이동 로봇은 지정된 순환로를 주행합니다. 컨베이어 화물은 시뮬레이션 시각에 맞춰 표시하며, 실제 PLC 제어, 창고관리시스템 연동, Nav2 경로 탐색은 구현 범위에서 제외했습니다.

- [조작법과 대시보드 지표](WAREHOUSE.md)
- [ROS 2 노드, 토픽, 좌표계와 테스트](warehouse_ros/README.md)
- [3D 장면](web/warehouse/view.js) · [게이트웨이](warehouse-server.mjs) · [시뮬레이터](warehouse_ros/warehouse_twin/)
- [외부 라이브러리와 글꼴 라이선스](web/vendor/)

## 테스트

프로젝트 루트에서 PowerShell로 실행합니다.

```powershell
node.exe --test tests/warehouse*.test.mjs
wsl.exe -d Ubuntu-24.04 -- bash -lc 'source /opt/ros/jazzy/setup.bash && cd warehouse_ros && python3 -B -m unittest discover -s test -v && python3 -B test/ros_probe.py -v'
```
