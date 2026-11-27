import "frida-il2cpp-bridge";

let speedMultiplier = 1.0;
let noclipEnabled = false;
let noKillCooldown = false;
let shapeshiftTargetId = -1;
let fullbrightEnabled = false;
let infiniteReach = false;
let zoomLevel = 3.0;
let teleportRequested = false;
let targetX = 0;
let targetY = 0;
let ghostChatVisible = false;
let frameCounter = 0;

Il2Cpp.perform(() => {
    const AssemblyCSharp = Il2Cpp.domain.assembly("Assembly-CSharp").image;
    const UnityEngineCore = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image;
    const UnityEnginePhysics2D = Il2Cpp.domain.assembly("UnityEngine.Physics2DModule").image;

    const PlayerPhysics = AssemblyCSharp.class("PlayerPhysics");
    const PlayerControl = AssemblyCSharp.class("PlayerControl");
    const ImpostorRole = AssemblyCSharp.tryClass("ImpostorRole");
    const Component = UnityEngineCore.class("UnityEngine.Component");
    const Transform = UnityEngineCore.class("UnityEngine.Transform");
    const Collider2D = UnityEnginePhysics2D.class("UnityEngine.Collider2D");

    const FixedUpdate = PlayerPhysics.method("FixedUpdate");
    const get_transform = Component.method<Il2Cpp.Object>("get_transform");
    const get_position = Transform.method<Il2Cpp.ValueType>("get_position");
    const set_position = Transform.method("set_position");
    const GetComponent = Component.method<Il2Cpp.Object>("GetComponent", 1);
    const set_enabled = Collider2D.method("set_enabled");

    if (ImpostorRole) {
        const FindClosestTarget = ImpostorRole.tryMethod<Il2Cpp.Object>("FindClosestTarget");
        if (FindClosestTarget) {
            FindClosestTarget.implementation = function () {
                if (!infiniteReach) {
                    return FindClosestTarget.bind(this).invoke();
                }

                const allPlayers = PlayerControl.field<Il2Cpp.Object>("AllPlayerControls").value;
                const localPlayer = PlayerControl.field<Il2Cpp.Object>("LocalPlayer").value;
                if (allPlayers.isNull() || localPlayer.isNull()) return new Il2Cpp.Object(NULL);

                const count = allPlayers.method<number>("get_Count").invoke();
                const getItem = allPlayers.method<Il2Cpp.Object>("get_Item", 1);

                for (let i = 0; i < count; i++) {
                    const candidate = getItem.invoke(i);
                    if (candidate.isNull() || candidate.equals(localPlayer)) continue;

                    const data = candidate.tryMethod<Il2Cpp.Object>("get_Data")?.invoke();
                    if (data && !data.isNull()) {
                        const isDead = data.tryField<boolean>("IsDead")?.value ?? false;
                        if (!isDead) {
                            return candidate;
                        }
                    }
                }

                return new Il2Cpp.Object(NULL);
            };
        }
    }

    const baseSpeed = 2.5;

    FixedUpdate.implementation = function () {
        FixedUpdate.bind(this).invoke();

        const myPlayer = this.field<Il2Cpp.Object>("myPlayer").value;
        const localPlayer = PlayerControl.field<Il2Cpp.Object>("LocalPlayer").value;
        if (myPlayer.isNull() || localPlayer.isNull()) return;
        if (!myPlayer.equals(localPlayer)) return;

        this.field("Speed").value = baseSpeed * speedMultiplier;
        this.field("GhostSpeed").value = baseSpeed * speedMultiplier;

        const collider = GetComponent.bind(myPlayer).invoke(Collider2D.type.object);
        if (!collider.isNull()) {
            set_enabled.bind(collider).invoke(!noclipEnabled);
        }

        if (noKillCooldown) {
            myPlayer.field("killTimer").value = 0.0;
        }

        const transform = get_transform.bind(myPlayer).invoke();
        const pos = get_position.bind(transform).invoke();

        if (teleportRequested) {
            pos.field("x").value = targetX;
            pos.field("y").value = targetY;
            set_position.bind(transform).invoke(pos);
            teleportRequested = false;
        }

        frameCounter++;
        if (frameCounter % 5 === 0) {
            send({
                type: "coords",
                x: Number(pos.field("x").value).toFixed(2),
                y: Number(pos.field("y").value).toFixed(2)
            });
        }

        if (fullbrightEnabled) {
            try {
                const GameObject = UnityEngineCore.class("UnityEngine.GameObject");
                const shadowQuad = GameObject.method<Il2Cpp.Object>("Find").invoke(Il2Cpp.string("ShadowQuad"));
                if (!shadowQuad.isNull()) {
                    shadowQuad.method("SetActive").invoke(false);
                }
    } catch (e) {}
}

    };

    console.log("[Frida] All hooks active!");
});

import "frida-il2cpp-bridge";

let ventAsCrewmateEnabled = true;

Il2Cpp.perform(() => {
    const AssemblyCSharp = Il2Cpp.domain.assembly("Assembly-CSharp").image;
    const UnityEngineCore = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image;

    const Vent = AssemblyCSharp.class("Vent");
    const PhysicsHelpers = AssemblyCSharp.class("PhysicsHelpers");
    const Constants = AssemblyCSharp.class("Constants");
    const Vector2 = UnityEngineCore.class("Vector2");

    Vent.method("CanUse").implementation = function (
        pc: Il2Cpp.Object,
        canUsePtr: NativePointer,
        couldUsePtr: NativePointer
    ): number {
        if (!ventAsCrewmateEnabled || pc.isNull() || pc.field<boolean>("IsDead").value) {
            return this.method("CanUse").invoke(pc, canUsePtr, couldUsePtr) as number;
        }

        const player = pc.field<Il2Cpp.Object>("Object").value;
        if (player.isNull()) {
            return this.method("CanUse").invoke(pc, canUsePtr, couldUsePtr) as number;
        }

        couldUsePtr.writeU8(1);

        const collider = player.method<Il2Cpp.Object>("get_Collider").invoke();
        const bounds = collider.method<Il2Cpp.ValueType>("get_bounds").invoke();
        const playerCenter3D = bounds.field<Il2Cpp.ValueType>("m_Center").value;

        const transform = (this as Il2Cpp.Object).method<Il2Cpp.Object>("get_transform").invoke();
        const ventPos3D = transform.method<Il2Cpp.ValueType>("get_position").invoke();

        const playerPos2D = Vector2.alloc();
        playerPos2D.method(".ctor", 2).invoke(
            playerCenter3D.field<number>("x").value,
            playerCenter3D.field<number>("y").value
        );

        const ventPos2D = Vector2.alloc();
        ventPos2D.method(".ctor", 2).invoke(
            ventPos3D.field<number>("x").value,
            ventPos3D.field<number>("y").value
        );

        const distance = Vector2.method<number>("Distance").invoke(playerPos2D, ventPos2D);

        const shipOnlyMask = Constants.method<number>("get_ShipOnlyMask").invoke();
        const isObstructed = PhysicsHelpers.method<boolean>("AnythingBetween", 5).invoke(
            collider,
            playerPos2D,
            ventPos2D,
            shipOnlyMask,
            false
        );

        const usableDistance = (this as Il2Cpp.Object).method<number>("get_UsableDistance").invoke();
        canUsePtr.writeU8(distance <= usableDistance && !isObstructed ? 1 : 0);

        return distance;
    };
});

function disableVentAsCrewmate() {
    ventAsCrewmateEnabled = false;

    Il2Cpp.scheduleOnMainThread(() => {
        const AssemblyCSharp = Il2Cpp.domain.assembly("Assembly-CSharp").image;
        const PlayerControl = AssemblyCSharp.class("PlayerControl");
        const RoleManager = AssemblyCSharp.class("RoleManager");
        const HudManager = AssemblyCSharp.class("HudManager");
        const Vent = AssemblyCSharp.class("Vent");

        const localPlayer = PlayerControl.field<Il2Cpp.Object>("LocalPlayer").value;
        if (localPlayer.isNull()) return;

        const data = localPlayer.method<Il2Cpp.Object>("get_Data").invoke();
        if (data.isNull()) return;

        const roleType = data.field<number>("RoleType").value;
        if (RoleManager.method<boolean>("IsImpostorRole").invoke(roleType)) return;

        const hud = HudManager.method<Il2Cpp.Object>("get_Instance").invoke();
        const ventBtn = hud.field<Il2Cpp.Object>("ImpostorVentButton").value;
        ventBtn.method<Il2Cpp.Object>("get_gameObject").invoke().method("SetActive").invoke(false);

        const currentVent = Vent.field<Il2Cpp.Object>("currentVent").value;
        if (!currentVent.isNull()) {
            currentVent.method("SetButtons").invoke(false);
            const ventId = currentVent.field<number>("Id").value;
            const myPhysics = localPlayer.field<Il2Cpp.Object>("MyPhysics").value;
            myPhysics.method("RpcExitVent").invoke(ventId);
        }
    });
}

function getPlayerList() {
    return Il2Cpp.perform(() => {
        const result: Array<{ name: string; colorId: number; isImpostor: boolean; isDead: boolean }> = [];
        const AssemblyCSharp = Il2Cpp.domain.assembly("Assembly-CSharp").image;
        const PlayerControl = AssemblyCSharp.class("PlayerControl");

        const allPlayers = PlayerControl.tryField<Il2Cpp.Object>("AllPlayerControls")?.value
            ?? PlayerControl.tryMethod<Il2Cpp.Object>("get_AllPlayerControls")?.invoke();

        if (!allPlayers || allPlayers.isNull()) {
            throw new Error("AllPlayerControls is null or not found");
        }

        const count = allPlayers.method<number>("get_Count").invoke();
        for (let i = 0; i < count; i++) {
            const pc = allPlayers.method<Il2Cpp.Object>("get_Item").invoke(i);
            if (pc.isNull()) continue;

            const data = pc.tryMethod<Il2Cpp.Object>("get_Data")?.invoke()
                ?? pc.tryField<Il2Cpp.Object>("Data")?.value;
            if (!data || data.isNull()) continue;

            const nameObj = data.tryMethod<Il2Cpp.String>("get_PlayerName")?.invoke()
                ?? data.tryField<Il2Cpp.String>("PlayerName")?.value;
            const name = nameObj ? nameObj.content ?? "Unknown" : "Unknown";

            const outfit = data.tryMethod<Il2Cpp.Object>("get_DefaultOutfit")?.invoke()
                ?? pc.tryMethod<Il2Cpp.Object>("get_CurrentOutfit")?.invoke();
            const colorId = outfit && !outfit.isNull()
                ? (outfit.tryField<number>("ColorId")?.value ?? 0)
                : 0;

            const isDead = data.tryMethod<boolean>("get_IsDead")?.invoke()
                ?? data.tryField<boolean>("IsDead")?.value
                ?? false;

            const role = data.tryMethod<Il2Cpp.Object>("get_Role")?.invoke()
                ?? data.tryField<Il2Cpp.Object>("Role")?.value;
            const isImpostor = role && !role.isNull()
                ? (role.tryMethod<boolean>("get_IsImpostor")?.invoke() ?? false)
                : false;

            const playerId = data.tryField<number>("PlayerId")?.value
                ?? data.tryMethod<number>("get_PlayerId")?.invoke()
                ?? -1;

            result.push({ name, colorId, isImpostor, isDead, playerId });
        }

        return result;
    });
}

function playAnim(animName: string): string {
    return Il2Cpp.perform(() => {
        const AssemblyCSharp = Il2Cpp.domain.assembly("Assembly-CSharp").image;
        const PlayerControl = AssemblyCSharp.class("PlayerControl");
        const ShipStatus = AssemblyCSharp.class("ShipStatus");

        const localPlayer = PlayerControl.tryField<Il2Cpp.Object>("LocalPlayer")?.value
            ?? PlayerControl.tryMethod<Il2Cpp.Object>("get_LocalPlayer")?.invoke();

        if (!localPlayer || localPlayer.isNull()) {
            return "Not in a match";
        }

        const ship = ShipStatus.tryField<Il2Cpp.Object>("Instance")?.value
            ?? ShipStatus.tryMethod<Il2Cpp.Object>("get_Instance")?.invoke();

        switch (animName) {
            case "MedBay Scan (On)": {
                const rpc = localPlayer.tryMethod("RpcSetScanner");
                if (rpc) rpc.invoke(true);
                else localPlayer.tryMethod("SetScanner")?.invoke(true);
                return "Started MedBay Scan";
            }

            case "MedBay Scan (Off)": {
                const rpc = localPlayer.tryMethod("RpcSetScanner");
                if (rpc) rpc.invoke(false);
                else localPlayer.tryMethod("SetScanner")?.invoke(false);
                return "Stopped MedBay Scan";
            }

            case "Vent Enter": {
                const physics = localPlayer.tryField<Il2Cpp.Object>("MyPhysics")?.value;
                physics?.tryMethod("RpcEnterVent")?.invoke(0);
                return "Triggered Vent Enter";
            }

            case "Vent Exit": {
                const physics = localPlayer.tryField<Il2Cpp.Object>("MyPhysics")?.value;
                physics?.tryMethod("RpcExitVent")?.invoke(0);
                return "Triggered Vent Exit";
            }

            case "Pet": {
                const cosmetics = localPlayer.tryField<Il2Cpp.Object>("cosmetics")?.value;
                const pet = cosmetics?.tryMethod<Il2Cpp.Object>("get_CurrentPet")?.invoke();
                if (pet && !pet.isNull()) {
                    localPlayer.tryMethod("RpcPet")?.invoke();
                    return "Petted companion";
                }
                return "No pet equipped";
            }

            case "Shields": {
                if (!ship || ship.isNull()) return "ShipStatus not loaded";
                ship.tryMethod("RpcUpdateSystem")?.invoke(7, 1);
                return "Triggered Shields visual";
            }

            case "Weapons": {
                if (!ship || ship.isNull()) return "ShipStatus not loaded";
                ship.tryMethod("RpcUpdateSystem")?.invoke(6, 1);
                return "Triggered Weapons laser";
            }

            case "Clear Asteroids / Trash": {
                if (!ship || ship.isNull()) return "ShipStatus not loaded";
                ship.tryMethod("RpcUpdateSystem")?.invoke(8, 1);
                return "Triggered Task visual";
            }

            default:
                return `Unknown animation: ${animName}`;
        }
    });
}

Il2Cpp.perform(() => {
    try {
        const AssemblyCSharp = Il2Cpp.domain.assembly("Assembly-CSharp").image;
        const UnityEngineCore = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image;

        const ShipStatus = AssemblyCSharp.class("ShipStatus");
        const CalculateLightRadius = ShipStatus.tryMethod<number>("CalculateLightRadius");
        if (CalculateLightRadius) {
            CalculateLightRadius.implementation = function (player: Il2Cpp.Object): number {
                if (fullbrightEnabled) return 999.0;
                return CalculateLightRadius.bind(this).invoke(player);
            };
        }

        const LightSource = AssemblyCSharp.tryClass("LightSource");
        if (LightSource) {
            const setViewDistance = LightSource.tryMethod("SetViewDistance");
            if (setViewDistance) {
                setViewDistance.implementation = function (distance: number) {
                    if (fullbrightEnabled) {
                        this.tryField<number>("viewDistance")!.value = 999.0;
                        return setViewDistance.bind(this).invoke(999.0);
                    }
                    return setViewDistance.bind(this).invoke(distance);
                };
            }
        }
    } catch (e) {
        console.log("[Frida] Fullbright hook error: " + e);
    }
});

Il2Cpp.perform(() => {
    const UnityEngineCore = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image;
    const AssemblyCSharp = Il2Cpp.domain.assembly("Assembly-CSharp").image;

    const Camera = UnityEngineCore.class("UnityEngine.Camera");
    const set_orthographicSize = Camera.method("set_orthographicSize");

    const FollowerCamera = AssemblyCSharp.tryClass("FollowerCamera");
    if (FollowerCamera) {
        const Update = FollowerCamera.tryMethod("Update");
        if (Update) {
            Update.implementation = function () {
                Update.bind(this).invoke();
                try {
                    const cam = Camera.method<Il2Cpp.Object>("get_main").invoke();
                    if (cam && !cam.isNull()) {
                        set_orthographicSize.bind(cam).invoke(zoomLevel);
                    }
                } catch (e) {}
            };
        }
    }
});

Il2Cpp.perform(() => {
    const AssemblyCSharp = Il2Cpp.domain.assembly("Assembly-CSharp").image;
    const UnityEngineCore = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image;
    const PlayerControl = AssemblyCSharp.class("PlayerControl");
    const Color = UnityEngineCore.class("UnityEngine.Color");

    const ChatController = AssemblyCSharp.tryClass("ChatController");
    if (ChatController) {
        const AddChat = ChatController.tryMethod("AddChat");
        if (AddChat) {
            AddChat.implementation = function (
                player: Il2Cpp.Object,
                chatText: Il2Cpp.String,
                censor: boolean
            ) {
                if (ghostChatVisible) {
                    const data = player.tryMethod<Il2Cpp.Object>("get_Data")?.invoke()
                        ?? player.tryField<Il2Cpp.Object>("Data")?.value;
                    const isDead = data?.tryField<boolean>("IsDead")?.value
                        ?? data?.tryMethod<boolean>("get_IsDead")?.invoke()
                        ?? false;

                    if (isDead) {
                        const bubble = this.tryMethod<Il2Cpp.Object>("GetPooledBubble")?.invoke();
                        if (bubble && !bubble.isNull()) {
                            bubble.tryMethod("Reset")?.invoke();

                            bubble.field<Il2Cpp.Object>("playerInfo").value = data!;

                            const localPlayer = PlayerControl.field<Il2Cpp.Object>("LocalPlayer").value;
                            if (player.equals(localPlayer)) {
                                bubble.tryMethod("SetRight")?.invoke();
                            } else {
                                bubble.tryMethod("SetLeft")?.invoke();
                            }

                            bubble.tryMethod("SetCosmetics")?.invoke(data);

                            const nameObj = data?.tryMethod<Il2Cpp.String>("get_PlayerName")?.invoke()
                                ?? data?.tryField<Il2Cpp.String>("PlayerName")?.value;
                            const nameStr = nameObj ?? Il2Cpp.string("?");
                            const white = Color.method<Il2Cpp.ValueType>("get_white").invoke();

                            bubble.tryMethod("SetName")?.invoke(nameStr, true, false, white);
                            bubble.tryMethod("SetText")?.invoke(chatText);
                            bubble.tryMethod("AlignChildren")?.invoke();
                            bubble.tryMethod<Il2Cpp.Object>("get_gameObject")
                                ?.invoke()
                                ?.tryMethod("SetActive")
                                ?.invoke(true);

                            this.tryMethod("AlignAllBubbles")?.invoke();

                            const scroller = this.field<Il2Cpp.Object>("scroller").value;
                            if (!scroller.isNull()) {
                                const inner = scroller.tryField<Il2Cpp.Object>("Inner")?.value
                                    ?? scroller.tryField<Il2Cpp.Object>("inner")?.value;
                                if (inner && !inner.isNull()) {
                                    const innerTransform = inner.tryMethod<Il2Cpp.Object>("get_transform")?.invoke();
                                    if (innerTransform && !innerTransform.isNull()) {
                                        const pos = innerTransform.tryMethod<Il2Cpp.ValueType>("get_localPosition")?.invoke();
                                        if (pos) {
                                            pos.field<number>("y").value = 0;
                                            innerTransform.tryMethod("set_localPosition")?.invoke(pos);
                                        }
                                    }
                                }
                            }
                        }
                        return;
                    }
                }
                AddChat.bind(this).invoke(player, chatText, censor);
            };
        }
    }
});

function fakeShapeshift(targetPlayerId: number) {
    Il2Cpp.perform(() => {
        const AssemblyCSharp = Il2Cpp.domain.assembly("Assembly-CSharp").image;
        const PlayerControl = AssemblyCSharp.class("PlayerControl");

        const localPlayer = PlayerControl.field<Il2Cpp.Object>("LocalPlayer").value;
        if (localPlayer.isNull()) return;

        const allPlayers = PlayerControl.field<Il2Cpp.Object>("AllPlayerControls").value;
        if (allPlayers.isNull()) return;

        const count = allPlayers.method<number>("get_Count").invoke();
        const getItem = allPlayers.method<Il2Cpp.Object>("get_Item", 1);

        for (let i = 0; i < count; i++) {
            const p = getItem.invoke(i);
            if (p.isNull()) continue;

            const data = p.tryMethod<Il2Cpp.Object>("get_Data")?.invoke()
                ?? p.tryField<Il2Cpp.Object>("Data")?.value;
            if (!data || data.isNull()) continue;

            const playerId = data.tryField<number>("PlayerId")?.value
                ?? data.tryMethod<number>("get_PlayerId")?.invoke()
                ?? -1;

            if (playerId === targetPlayerId) {
                localPlayer.tryMethod("RpcShapeshift")?.invoke(p, true);
                return;
            }
        }
    });
}

function revertShapeshift() {
    Il2Cpp.perform(() => {
        const AssemblyCSharp = Il2Cpp.domain.assembly("Assembly-CSharp").image;
        const PlayerControl = AssemblyCSharp.class("PlayerControl");

        const localPlayer = PlayerControl.field<Il2Cpp.Object>("LocalPlayer").value;
        if (localPlayer.isNull()) return;
        localPlayer.tryMethod("RpcShapeshift")?.invoke(localPlayer, true);
    });
}

rpc.exports = {
    setSpeed(mult: number) { speedMultiplier = mult; },
    setNoclip(enabled: boolean) { noclipEnabled = enabled; },
    setNoKillCooldown(enabled: boolean) { noKillCooldown = enabled; },
    setInfiniteReach(enabled: boolean) { infiniteReach = enabled; },
    teleport(x: number, y: number) {
        targetX = x;
        targetY = y;
        teleportRequested = true;
    },
    setVentAsCrewmate(enabled: boolean) {
        if (enabled) {
            ventAsCrewmateEnabled = true;
        } else {
            disableVentAsCrewmate();
        }
    },
    getPlayerList,
    playAnim,
    setFullbright(enabled: boolean) {
        fullbrightEnabled = enabled;
    },
    setZoom(level: number) { zoomLevel = level; },
    setGhostChat(enabled: boolean) { ghostChatVisible = enabled; },
    fakeShapeshift,
    revertShapeshift,
};
