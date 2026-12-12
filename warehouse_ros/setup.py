from setuptools import setup

setup(
    name="warehouse_twin",
    version="0.1.0",
    packages=["warehouse_twin"],
    data_files=[
        ("share/ament_index/resource_index/packages", ["resource/warehouse_twin"]),
        ("share/warehouse_twin", ["package.xml"]),
    ],
    entry_points={"console_scripts": [
        "controller = warehouse_twin.nodes:controller_main",
        "bridge = warehouse_twin.nodes:bridge_main",
    ]},
)
