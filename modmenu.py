import frida
import dearpygui.dearpygui as dpg
import tkinter
import pynput

try:
    session = frida.attach("Among Us.exe")
    with open("_agent.js", "r", encoding="utf-8") as f:
        script = session.create_script(f.read())
except Exception as e:
    print(f"Failed to attach to Among Us.exe: {e}")
    exit(1)

live_coords = {"x": 0.0, "y": 0.0}

PLAYER_COLORS = {
    0: (197, 17, 17, 255),     # Red
    1: (19, 46, 209, 255),     # Blue
    2: (17, 127, 45, 255),     # Green
    3: (237, 84, 186, 255),    # Pink
    4: (239, 125, 13, 255),    # Orange
    5: (245, 245, 87, 255),    # Yellow
    6: (63, 71, 78, 255),      # Black
    7: (214, 224, 240, 255),   # White
    8: (107, 47, 187, 255),    # Purple
    9: (113, 73, 30, 255),     # Brown
    10: (56, 254, 220, 255),   # Cyan
    11: (80, 239, 57, 255),    # Lime
    12: (95, 29, 46, 255),     # Maroon
    13: (236, 192, 211, 255),  # Rose
    14: (255, 254, 190, 255),  # Banana
    15: (112, 132, 151, 255),  # Gray
    16: (146, 135, 118, 255),  # Tan
    17: (236, 117, 120, 255),  # Coral
}

ANIMATIONS = [
    "MedBay Scan (On)",
    "MedBay Scan (Off)",
    "Shields",
    "Weapons",
    "Clear Asteroids / Trash",
    "Vent Enter",
    "Vent Exit",
    "Pet",
]

def on_play_anim_click():
    selected = dpg.get_value("anim_combo")

def on_message(message, data):
    if message["type"] == "send":
        payload = message["payload"]
        if payload.get("type") == "coords":
            live_coords["x"] = float(payload["x"])
            live_coords["y"] = float(payload["y"])

script.on("message", on_message)
script.load()

def on_speed_change(sender, app_data):
    script.exports_sync.set_speed(app_data)

def on_noclip_toggle(sender, app_data):
    script.exports_sync.set_noclip(app_data)

def on_no_cooldown_toggle(sender, app_data):
    script.exports_sync.set_no_kill_cooldown(app_data)

def on_infinite_reach_toggle(sender, app_data):
    script.exports_sync.set_infinite_reach(app_data)

def on_tracers_toggle(sender, app_data):
    script.exports_sync.set_tracers(app_data)

def on_teleport_click():
    x = dpg.get_value("input_x")
    y = dpg.get_value("input_y")
    script.exports_sync.teleport(x, y)

def on_copy_current_pos():
    dpg.set_value("input_x", live_coords["x"])
    dpg.set_value("input_y", live_coords["y"])

def on_zoom_change(sender, app_data):
    script.exports_sync.set_zoom(app_data)

def on_ghost_chat_toggle(sender, app_data):
    script.exports_sync.set_ghost_chat(app_data)

def on_reset_zoom():
    dpg.set_value("zoom_slider", 3.0)
    script.exports_sync.set_zoom(3.0)

def teleport_preset(x, y):
    dpg.set_value("input_x", x)
    dpg.set_value("input_y", y)
    script.exports_sync.teleport(x, y)

def on_fullbright_toggle(sender, app_data):
    script.exports_sync.set_fullbright(app_data)

def toggle_vent_as_crewmate(sender, app_data):
    script.exports_sync.set_vent_as_crewmate(app_data)

selected_player = {"name": None, "index": None, "playerId": None}

def refresh_player_list(sender=None, app_data=None, user_data=None):
    if not dpg.does_item_exist("player_list_container"):
        return

    dpg.delete_item("player_list_container", children_only=True)

    try:
        players = script.exports_sync.get_player_list()
    except Exception as e:
        dpg.add_text(f"Error: {e}", parent="player_list_container", color=(255, 100, 100, 255))
        return

    if not players:
        dpg.add_text("No players found", parent="player_list_container", color=(150, 150, 150, 255))
        return

    for i, p in enumerate(players):
        bar_color = PLAYER_COLORS.get(p["colorId"], (255, 255, 255, 255))

        if p["isImpostor"]:
            name_color = (255, 65, 65, 255)
        elif p["isDead"]:
            name_color = (130, 130, 130, 255)
        else:
            name_color = (255, 255, 255, 255)

        display_name = f"{p['name']} (Dead)" if p["isDead"] else p["name"]
        tag = f"player_selectable_{i}"

        def on_select(sender, app_data, user_data):
            idx, name, player_id = user_data
            for j in range(50):
                t = f"player_selectable_{j}"
                if dpg.does_item_exist(t) and t != sender:
                    dpg.set_value(t, False)
            selected_player["name"] = name
            selected_player["index"] = idx
            selected_player["playerId"] = player_id
            dpg.set_value("selected_player_text", f"Selected: {name}")

        with dpg.group(horizontal=True, parent="player_list_container"):
            dpg.add_text("[#=~-", color=bar_color)
            dpg.add_selectable(
                label=display_name,
                tag=tag,
                callback=on_select,
                user_data=(i, p["name"], p.get("playerId", -1)),
                span_columns=True
            )
            with dpg.theme() as sel_theme:
                with dpg.theme_component(dpg.mvSelectable):
                    dpg.add_theme_color(dpg.mvThemeCol_Text, name_color)
            dpg.bind_item_theme(tag, sel_theme)

def on_shapeshift_click():
    pid = selected_player.get("playerId")
    if pid is None or pid == -1:
        return
    script.exports_sync.fake_shapeshift(pid)

def on_revert_shapeshift():
    script.exports_sync.revert_shapeshift()

def on_play_anim_click():
    selected = dpg.get_value("anim_combo")
    status = script.exports_sync.play_anim(selected)

dpg.create_context()

with dpg.theme() as global_theme:
    with dpg.theme_component(dpg.mvAll):
        # backgrounds
        dpg.add_theme_color(dpg.mvThemeCol_WindowBg,         (15, 15, 20, 255))
        dpg.add_theme_color(dpg.mvThemeCol_ChildBg,          (20, 20, 28, 255))
        dpg.add_theme_color(dpg.mvThemeCol_PopupBg,          (20, 20, 28, 255))
        dpg.add_theme_color(dpg.mvThemeCol_FrameBg,          (30, 30, 42, 255))
        dpg.add_theme_color(dpg.mvThemeCol_FrameBgHovered,   (45, 45, 65, 255))
        dpg.add_theme_color(dpg.mvThemeCol_FrameBgActive,    (55, 55, 80, 255))

        # tabs
        dpg.add_theme_color(dpg.mvThemeCol_Tab,              (30, 30, 42, 255))
        dpg.add_theme_color(dpg.mvThemeCol_TabHovered,       (80, 60, 160, 255))
        dpg.add_theme_color(dpg.mvThemeCol_TabActive,        (100, 70, 200, 255))
        dpg.add_theme_color(dpg.mvThemeCol_TabUnfocused,     (25, 25, 35, 255))
        dpg.add_theme_color(dpg.mvThemeCol_TabUnfocusedActive, (70, 55, 140, 255))

        # title
        dpg.add_theme_color(dpg.mvThemeCol_TitleBg,          (15, 15, 20, 255))
        dpg.add_theme_color(dpg.mvThemeCol_TitleBgActive,    (100, 70, 200, 255))
        dpg.add_theme_color(dpg.mvThemeCol_TitleBgCollapsed, (15, 15, 20, 255))

        # buttons
        dpg.add_theme_color(dpg.mvThemeCol_Button,           (60, 45, 120, 255))
        dpg.add_theme_color(dpg.mvThemeCol_ButtonHovered,    (80, 60, 160, 255))
        dpg.add_theme_color(dpg.mvThemeCol_ButtonActive,     (100, 70, 200, 255))

        # sliders and checkboxes
        dpg.add_theme_color(dpg.mvThemeCol_SliderGrab,       (120, 90, 220, 255))
        dpg.add_theme_color(dpg.mvThemeCol_SliderGrabActive, (150, 110, 255, 255))
        dpg.add_theme_color(dpg.mvThemeCol_CheckMark,        (150, 110, 255, 255))

        # header (combo dropdown)
        dpg.add_theme_color(dpg.mvThemeCol_Header,           (60, 45, 120, 255))
        dpg.add_theme_color(dpg.mvThemeCol_HeaderHovered,    (80, 60, 160, 255))
        dpg.add_theme_color(dpg.mvThemeCol_HeaderActive,     (100, 70, 200, 255))

        # scrollbar
        dpg.add_theme_color(dpg.mvThemeCol_ScrollbarBg,      (15, 15, 20, 255))
        dpg.add_theme_color(dpg.mvThemeCol_ScrollbarGrab,    (60, 45, 120, 255))
        dpg.add_theme_color(dpg.mvThemeCol_ScrollbarGrabHovered, (80, 60, 160, 255))
        dpg.add_theme_color(dpg.mvThemeCol_ScrollbarGrabActive,  (100, 70, 200, 255))

        # separator and border
        dpg.add_theme_color(dpg.mvThemeCol_Separator,        (60, 45, 120, 255))
        dpg.add_theme_color(dpg.mvThemeCol_Border,           (60, 45, 120, 80))

        # text
        dpg.add_theme_color(dpg.mvThemeCol_Text,             (220, 220, 235, 255))
        dpg.add_theme_color(dpg.mvThemeCol_TextDisabled,     (100, 100, 120, 255))

        # roundness
        dpg.add_theme_style(dpg.mvStyleVar_WindowRounding,    8)
        dpg.add_theme_style(dpg.mvStyleVar_ChildRounding,     6)
        dpg.add_theme_style(dpg.mvStyleVar_FrameRounding,     6)
        dpg.add_theme_style(dpg.mvStyleVar_GrabRounding,      6)
        dpg.add_theme_style(dpg.mvStyleVar_TabRounding,       6)
        dpg.add_theme_style(dpg.mvStyleVar_PopupRounding,     6)
        dpg.add_theme_style(dpg.mvStyleVar_ScrollbarRounding, 6)

        # spacing
        dpg.add_theme_style(dpg.mvStyleVar_WindowPadding,    10, 10)
        dpg.add_theme_style(dpg.mvStyleVar_FramePadding,      6,  4)
        dpg.add_theme_style(dpg.mvStyleVar_ItemSpacing,       8,  6)
        dpg.add_theme_style(dpg.mvStyleVar_ItemInnerSpacing,  6,  4)
        dpg.add_theme_style(dpg.mvStyleVar_WindowBorderSize,  1)
        dpg.add_theme_style(dpg.mvStyleVar_FrameBorderSize,   0)
        dpg.add_theme_style(dpg.mvStyleVar_ScrollbarSize,     10)
        dpg.add_theme_style(dpg.mvStyleVar_GrabMinSize,       10)

dpg.bind_theme(global_theme)

with dpg.window(label="Dear ImACheater", tag="main_window", width=400, height=330):
    with dpg.tab_bar():
        with dpg.tab(label="Movement"):
            dpg.add_slider_float(
                label="SpeedHack",
                default_value=1.0,
                min_value=0.5,
                max_value=8.0,
                callback=on_speed_change
            )
            dpg.add_checkbox(label="NoClip", callback=on_noclip_toggle)

        with dpg.tab(label="Advantages"):
            dpg.add_checkbox(label="No Kill Cooldown (Offline)", callback=on_no_cooldown_toggle)
            dpg.add_checkbox(label="Infinite Kill Reach", callback=on_infinite_reach_toggle)
            dpg.add_checkbox(label="Vent as Crewmate (NW)", callback=toggle_vent_as_crewmate)

        with dpg.tab(label="TP"):
            dpg.add_input_float(label="Target X", tag="input_x", default_value=0.0, step=0.5)
            dpg.add_input_float(label="Target Y", tag="input_y", default_value=0.0, step=0.5)

            with dpg.group(horizontal=True):
                dpg.add_button(label="Teleport Now", callback=on_teleport_click)
                dpg.add_button(label="Copy Current Pos", callback=on_copy_current_pos)

            dpg.add_separator()
            dpg.add_text("TP (Skeld):")
            with dpg.group(horizontal=True):
                dpg.add_button(label="Cafeteria", callback=lambda: teleport_preset(-1.0, 1.0))
                dpg.add_button(label="Weapons", callback=lambda: teleport_preset(9.5, 2.0))
                dpg.add_button(label="Reactor", callback=lambda: teleport_preset(-20.5, -5.5))
                dpg.add_button(label="Ejection Area", callback=lambda: teleport_preset(-0.61, 10.71))
                dpg.add_button(label="Medbay", callback=lambda: teleport_preset(-9.16, -3.0))
            with dpg.group(horizontal=True):
                dpg.add_button(label="Storage", callback=lambda: teleport_preset(-1.57, -9.89))
                dpg.add_button(label="Navigation", callback=lambda: teleport_preset(16.51, -4.58))
                dpg.add_button(label="O2", callback=lambda: teleport_preset(6.520, -3.410))
                dpg.add_button(label="Admin", callback=lambda: teleport_preset(4.510, -7.410))
                dpg.add_button(label="Shields", callback=lambda: teleport_preset(9.170, -12.200))
                dpg.add_button(label="Security", callback=lambda: teleport_preset(-13.240, -5.280))
            with dpg.group(horizontal=True):
                dpg.add_button(label="Communications", callback=lambda: teleport_preset(4.010, -15.610))
                dpg.add_button(label="Electrical", callback=lambda: teleport_preset(-8.210, -8.360))
                dpg.add_button(label="Lower Engine", callback=lambda: teleport_preset(-15.350, -11.340))
                dpg.add_button(label="Upper Engine", callback=lambda: teleport_preset(-15.350, 0.780))

        with dpg.tab(label="Players"):
            dpg.add_button(label="Refresh Player List", callback=refresh_player_list)
            dpg.add_separator()
            with dpg.child_window(tag="player_list_container", border=False):
                dpg.add_text("Click Refresh Player List...", color=(150, 150, 150, 255))
            dpg.add_separator()
            dpg.add_text("No player selected", tag="selected_player_text", color=(150, 150, 150, 255))
            dpg.add_separator()
            with dpg.group(horizontal=True):
                dpg.add_button(label="Shapeshift as Player (Offline)", callback=on_shapeshift_click)

        with dpg.tab(label="Anims"):
            dpg.add_combo(ANIMATIONS, label="Select Anim", tag="anim_combo")
            dpg.add_button(label="Play Anim", callback=on_play_anim_click)

        with dpg.tab(label="Visuals"):
            dpg.add_checkbox(label="Fullbright", callback=on_fullbright_toggle)
            dpg.add_slider_float(label="Zoom Level", default_value=3.0, min_value=1.0, max_value=12.0, tag="zoom_slider", callback=on_zoom_change)
            with dpg.group(horizontal=True):
                dpg.add_button(label="Reset Zoom", callback=on_reset_zoom)
            dpg.add_checkbox(label="Ghost Chat", callback=on_ghost_chat_toggle)

        with dpg.tab(label="Misc"):
            dpg.add_button(label="Revert Shapeshift", callback=on_revert_shapeshift)

dpg.create_viewport(title="G4L4X7M0DZ", width=480, height=450, always_on_top=True)
dpg.setup_dearpygui()
dpg.show_viewport()
dpg.set_primary_window("main_window", True)
dpg.start_dearpygui()

dpg.destroy_context()
session.detach()
