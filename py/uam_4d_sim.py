"""
4D Urban Air Mobility (eVTOL & Drone) Corridor Reservation & Conflict Resolver.
Prototype companion to the ongoing eVTOL / UAM Air Traffic Control research.
"""

import argparse
import heapq
import math
import time
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple


@dataclass(frozen=True)
class Waypoint3D:
    node_id: str
    x_km: float
    y_km: float
    alt_m: float
    noise_weight: float = 1.0  # >1.0 over residential/hospital zones
    has_charger: bool = False


@dataclass
class WeatherCell:
    name: str
    cx_km: float
    cy_km: float
    radius_km: float
    min_alt_m: float
    max_alt_m: float
    severity: float  # 0..1


@dataclass
class FlightPlan4D:
    flight_id: str
    origin: str
    destination: str
    cruise_speed_kmh: float
    battery_range_km: float
    departure_s: float
    waypoints: List[Tuple[str, float]]  # (node_id, arrival_time_s)
    total_distance_km: float
    noise_cost: float
    rerouted: bool = False


class UrbanAirspace4D:
    """
    Space-time reservation grid for low-altitude UAM corridors.
    Guarantees horizontal + vertical separation across discrete time slots.
    """

    def __init__(self, sep_horizontal_km: float = 0.4, sep_vertical_m: float = 40.0, slot_seconds: float = 15.0):
        self.nodes: Dict[str, Waypoint3D] = {}
        self.edges: Dict[str, List[str]] = {}
        self.weather: List[WeatherCell] = []
        self.reservations: List[Tuple[str, str, float, float]] = []  # (flight_id, node_id, t_start, t_end)
        self.sep_h = sep_horizontal_km
        self.sep_v = sep_vertical_m
        self.slot_s = slot_seconds

    def add_waypoint(self, wp: Waypoint3D):
        self.nodes[wp.node_id] = wp
        self.edges.setdefault(wp.node_id, [])

    def connect(self, a: str, b: str):
        self.edges[a].append(b)
        self.edges[b].append(a)

    def distance_km(self, a: str, b: str) -> float:
        wa, wb = self.nodes[a], self.nodes[b]
        dz_km = (wa.alt_m - wb.alt_m) / 1000.0
        return math.sqrt((wa.x_km - wb.x_km) ** 2 + (wa.y_km - wb.y_km) ** 2 + dz_km ** 2)

    def weather_penalty(self, wp: Waypoint3D) -> float:
        penalty = 0.0
        for cell in self.weather:
            if cell.min_alt_m <= wp.alt_m <= cell.max_alt_m:
                d = math.hypot(wp.x_km - cell.cx_km, wp.y_km - cell.cy_km)
                if d <= cell.radius_km:
                    penalty += 25.0 * cell.severity
        return penalty

    def has_conflict(self, node_id: str, t_arrival: float) -> Optional[str]:
        wp = self.nodes[node_id]
        for fid, other_node, t0, t1 in self.reservations:
            if t_arrival < t0 - self.slot_s or t_arrival > t1 + self.slot_s:
                continue
            owp = self.nodes[other_node]
            dh = math.hypot(wp.x_km - owp.x_km, wp.y_km - owp.y_km)
            dv = abs(wp.alt_m - owp.alt_m)
            if dh < self.sep_h and dv < self.sep_v:
                return fid
        return None

    def plan_flight(
        self,
        flight_id: str,
        origin: str,
        destination: str,
        departure_s: float,
        cruise_speed_kmh: float = 90.0,
        battery_range_km: float = 25.0,
        noise_alpha: float = 0.6,
    ) -> Optional[FlightPlan4D]:
        # Multi-objective A* over (node, time) balancing distance, noise sensitivity, weather, and 4D conflicts
        speed_kms = cruise_speed_kmh / 3600.0
        pq = [(0.0, 0.0, departure_s, origin, [(origin, departure_s)], 0.0, False)]
        best_cost: Dict[str, float] = {}

        while pq:
            f_score, g_cost, cur_t, cur_node, path, dist_km, rerouted = heapq.heappop(pq)
            if cur_node == destination:
                for nid, t_arr in path:
                    self.reservations.append((flight_id, nid, t_arr, t_arr + self.slot_s))
                return FlightPlan4D(
                    flight_id=flight_id,
                    origin=origin,
                    destination=destination,
                    cruise_speed_kmh=cruise_speed_kmh,
                    battery_range_km=battery_range_km,
                    departure_s=departure_s,
                    waypoints=path,
                    total_distance_km=round(dist_km, 2),
                    noise_cost=round(g_cost - dist_km, 2),
                    rerouted=rerouted,
                )

            if cur_node in best_cost and g_cost >= best_cost[cur_node]:
                continue
            best_cost[cur_node] = g_cost

            for nxt in self.edges.get(cur_node, []):
                seg_dist = self.distance_km(cur_node, nxt)
                new_dist = dist_km + seg_dist
                if new_dist > battery_range_km and not self.nodes[nxt].has_charger:
                    continue

                t_arr = cur_t + (seg_dist / speed_kms)
                local_rerouted = rerouted
                conflict_fid = self.has_conflict(nxt, t_arr)
                if conflict_fid is not None:
                    # Apply minor time-slot hold (15s) or pay penalty so alternate altitude/corridor wins
                    t_arr += self.slot_s * 1.5
                    local_rerouted = True
                    if self.has_conflict(nxt, t_arr) is not None:
                        continue

                wp_nxt = self.nodes[nxt]
                step_cost = seg_dist * (1.0 + noise_alpha * (wp_nxt.noise_weight - 1.0)) + self.weather_penalty(wp_nxt)
                if local_rerouted and not rerouted:
                    step_cost += 1.2
                h = self.distance_km(nxt, destination)
                heapq.heappush(pq, (g_cost + step_cost + h, g_cost + step_cost, t_arr, nxt, path + [(nxt, round(t_arr, 1))], new_dist, local_rerouted))

        return None


def build_kathmandu_valley_demo() -> UrbanAirspace4D:
    airspace = UrbanAirspace4D()
    # Two altitude layers (150m low corridor, 220m express corridor) across a 10x8 km urban mesh
    pts = [
        ("VP_PATAN", 0.0, 0.0, 150, 1.0, True),
        ("VP_TIA", 5.2, 2.8, 150, 1.1, True),
        ("VP_THAMEL", 2.0, 4.6, 150, 1.8, True),
        ("VP_BHAKTAPUR", 9.0, 1.4, 150, 1.2, True),
        ("C1_LOW", 2.4, 1.8, 150, 1.6, False),
        ("C1_HIGH", 2.4, 1.8, 220, 1.1, False),
        ("C2_LOW", 5.0, 0.6, 150, 1.2, False),
        ("C2_HIGH", 5.0, 0.6, 220, 1.0, False),
        ("C3_LOW", 3.8, 4.2, 150, 1.4, False),
        ("C3_HIGH", 3.8, 4.2, 220, 1.0, False),
        ("C4_CHARGER", 6.8, 2.2, 150, 1.0, True),
    ]
    for nid, x, y, alt, nw, chg in pts:
        airspace.add_waypoint(Waypoint3D(nid, x, y, alt, nw, chg))

    links = [
        ("VP_PATAN", "C1_LOW"), ("VP_PATAN", "C1_HIGH"), ("VP_PATAN", "C2_LOW"),
        ("C1_LOW", "C1_HIGH"), ("C1_LOW", "VP_TIA"), ("C1_HIGH", "VP_TIA"),
        ("C1_LOW", "VP_THAMEL"), ("C1_HIGH", "C3_HIGH"), ("C3_LOW", "VP_THAMEL"),
        ("C3_LOW", "VP_TIA"), ("C3_HIGH", "VP_TIA"), ("C3_HIGH", "C3_LOW"),
        ("C2_LOW", "C2_HIGH"), ("C2_LOW", "VP_TIA"), ("C2_HIGH", "C4_CHARGER"),
        ("VP_TIA", "C4_CHARGER"), ("C4_CHARGER", "VP_BHAKTAPUR"), ("C2_LOW", "VP_BHAKTAPUR"),
    ]
    for a, b in links:
        airspace.connect(a, b)

    # Simulated micro-weather squall cell near C1_LOW
    airspace.weather.append(WeatherCell("Monsoon_Squall_A", cx_km=2.4, cy_km=1.8, radius_km=0.9, min_alt_m=100, max_alt_m=180, severity=0.85))
    return airspace


def main():
    parser = argparse.ArgumentParser(description="4D eVTOL/UAM Air Traffic Control Corridor Simulator")
    parser.add_argument("--flights", type=int, default=6, help="Number of concurrent urban flights to schedule")
    args = parser.parse_args()

    airspace = build_kathmandu_valley_demo()
    missions = [
        ("UAM-101", "VP_PATAN", "VP_BHAKTAPUR", 0.0),
        ("UAM-102", "VP_PATAN", "VP_BHAKTAPUR", 5.0),
        ("UAM-103", "VP_THAMEL", "VP_BHAKTAPUR", 10.0),
        ("UAM-104", "VP_BHAKTAPUR", "VP_THAMEL", 15.0),
        ("UAM-105", "VP_PATAN", "VP_THAMEL", 20.0),
        ("UAM-106", "VP_TIA", "VP_PATAN", 25.0),
    ][: args.flights]

    t0 = time.perf_counter()
    plans = []
    for fid, orig, dst, dep in missions:
        plan = airspace.plan_flight(fid, orig, dst, departure_s=dep)
        plans.append(plan)
    dt_ms = (time.perf_counter() - t0) * 1000.0

    print(f"4D UAM Airspace Scheduler | Active Weather Cells: {len(airspace.weather)} | Solved {len(plans)} flights in {dt_ms:.2f} ms")
    print("-" * 92)
    for p in plans:
        if p is None:
            print("  [REJECTED] No conflict-free corridor found")
            continue
        route_str = " -> ".join(f"{n}@{t:.0f}s" for n, t in p.waypoints)
        flag = " [DECONFLICTED]" if p.rerouted else ""
        print(f"  {p.flight_id:8s} | {p.total_distance_km:5.2f} km | {route_str}{flag}")


if __name__ == "__main__":
    main()
