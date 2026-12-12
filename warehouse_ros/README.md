# 창고 크레인 및 이동 로봇과 ROS 2 Jazzy

Windows에서 [Warehouse-ROS2.cmd](../Warehouse-ROS2.cmd)를 실행하면 WSL의 Ubuntu 24.04에서 ROS 2 노드 두 개가 시작됩니다. 기본값은 로컬 호스트 전용 도메인 87입니다. 기존 장비와 분리된 시뮬레이션입니다. 실제 설비의 운전 명령이나 경보 해제로 사용하지 마세요.

## 데이터 흐름

- `/warehouse/stacker_controller`가 크레인 14대의 주행, 승강, 포크 위치와 팔레트 이동을 계산합니다. 각 크레인은 전용 입출고대와 지정된 한 칸 사이를 왕복합니다. 10호기는 초기 상태에서 팔레트를 들고 장애로 정지합니다.
- 같은 노드에서 이동 로봇(AMR) 24대가 반경 3m의 모서리를 갖는 네 순환로를 따라 움직입니다. 순환로마다 6대가 등간격으로 주행합니다. 주행 경로는 고정돼 있고 Nav2 경로 탐색이나 장애물 회피는 적용하지 않습니다.
- `/warehouse/stdio_bridge`가 화면의 명령을 ROS 2 토픽에 발행하고, ROS 2에서 받은 상태를 줄 단위 JSON으로 전달합니다. 기본 실행기는 두 노드를 한 Python 프로세스에서 실행합니다. 표준 입력을 닫으면 종료합니다.
- 시뮬레이션은 축별 가감속과 포크 인계 위치를 계산합니다. 충돌 물리, 센서 오차, 실제 PLC 인터록은 모사하지 않습니다. 정지나 장애 해제 시 멈춘 지점의 시간부터 다시 진행합니다.

| 토픽 | ROS 메시지 형식 | 내용 |
|---|---|---|
| `/warehouse/command` | `std_msgs/msg/String` | JSON 명령 한 건 |
| `/warehouse/state` | `std_msgs/msg/String` | 약 20Hz JSON 상태. 일시정지 중에도 seq 증가 |
| `/warehouse/joint_states` | `sensor_msgs/msg/JointState` | 14대 × 3개 직선축의 변위(m)와 실제 경과 시간 기준 속도(m/s) |
| `/warehouse/amr_poses` | `geometry_msgs/msg/PoseArray` | warehouse 좌표계 기준 이동 로봇 24대의 위치와 회전 |
| `/tf` | `tf2_msgs/msg/TFMessage` | warehouse → crane_01/base_link → crane_01/carriage_link → crane_01/fork_link 등 42개 변환 |

화면 좌표 `(x, lift, z + fork)`가 포크 위 팔레트 바닥의 중심입니다. ROS 좌표는 `(x, -z - fork, lift)`입니다. 포크 조인트 양의 방향은 ROS의 -Y입니다. 숫자 단위는 미터입니다.

상태의 `time`은 시뮬레이션 시간(초)이고 `paused`와 `speed`가 전체 실행 상태입니다. `cranes` 배열에 호기별 `id, x, z, lift, fork, vx, vy, loaded, phase, fault, bay, level, side, stored, cycles`가 들어갑니다. `vx, vy`는 시뮬레이션 시간 기준 주행·승강 속도입니다. `loaded`면 포크에, `stored`면 지정된 랙에, 둘 다 거짓이면 입출고대에 팔레트가 있습니다. `cycles`는 하역 횟수입니다.

작업 순서는 `to_rack`(랙으로 이동) → `store`(적치) → `retrieve`(인출) → `to_dock`(입출고대로 이동) → `unload`(하역) → `pickup`(상차)입니다. 장애 중에는 `fault`가 참이며 작업 단계는 유지됩니다.

`amrs` 배열과 `PoseArray.poses`는 모두 A01~A06, B01~B06, C01~C06, D01~D06 순서입니다. JSON의 각 항목은 `[x, z, yaw]`입니다. ROS 좌표는 `(x, -z, 0)`이고 방향각은 라디안 단위입니다. yaw가 0이면 화면의 +X 방향, −π/2이면 +Z 방향입니다. 회전 보간 시 0과 −2π 사이에서 최단 각도 차를 사용하세요.

| 순환로 | 화면 X 범위(m) | 화면 Z 범위(m) | 기본 주행 속도(m/s) |
|---|---|---|---|
| A | −49.5 ~ 49 | −102 ~ −48 | 2.00 |
| B | −49.5 ~ 49 | 48 ~ 102 | 1.85 |
| C | −94 ~ −54 | −103 ~ 103 | 2.20 |
| D | −49.5 ~ 44 | −44 ~ 46 | 1.75 |

호기별 명령은 크레인 1~14호에 적용합니다. 전체 일시정지와 배속(0.5, 1, 2)은 크레인과 이동 로봇에 함께 적용합니다.

```jsonl
{"op":"fault","id":10}
{"op":"demo","id":10}
{"op":"reset","id":10}
{"op":"pause","value":true}
{"op":"pause","value":false}
{"op":"speed","value":2}
```

`demo` 명령은 자동 시연 시작 시 10번 크레인만 첫 경보 위치로 돌리고 전체 일시 정지를 해제합니다. 하역 횟수는 유지합니다. `fault`는 현재 위치에서 정지시킵니다.

## WSL에서 실행 상태 확인

창고가 열린 상태에서 별도의 Ubuntu 셸을 사용합니다. 실행기에서 `WAREHOUSE_ROS_DOMAIN_ID`를 변경했다면 아래 번호도 맞춰 주세요.

```bash
source /opt/ros/jazzy/setup.bash
export ROS_DOMAIN_ID=87 ROS_AUTOMATIC_DISCOVERY_RANGE=LOCALHOST
ros2 node list
ros2 topic echo /warehouse/joint_states --once
ros2 topic echo /warehouse/amr_poses --once
ros2 topic echo /warehouse/state --once --field data
```

## 검증 및 선택적 분리 실행

아래 명령은 WSL의 `warehouse_ros` 폴더에서 실행합니다. 통합 검사는 기본 창고와 분리된 도메인 84에서 동작합니다. 동일한 테스트를 동시에 두 번 시작하지 마세요.

```bash
source /opt/ros/jazzy/setup.bash
python3 -B -m unittest discover -s test -v
python3 -B test/ros_probe.py -v
```

개발 중 노드를 별도 프로세스로 실행할 때는 `colcon build --paths .`로 빌드합니다. 두 셸에서 각각 `source /opt/ros/jazzy/setup.bash`, `source install/setup.bash`, `export ROS_DOMAIN_ID=85 ROS_AUTOMATIC_DISCOVERY_RANGE=LOCALHOST`를 실행하세요. 첫 셸에서 `ros2 run warehouse_twin controller`를, 두 번째 셸에서 `ros2 run warehouse_twin bridge`를 시작합니다. 두 번째 셸에 위의 JSON 명령을 한 줄씩 입력하면 ROS 2를 통과한 결과가 출력됩니다.
