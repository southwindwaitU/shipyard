//角色类
export class Character {
            constructor(name, hp, atk, def) {
                this.name = name
                this.hp = hp
                this.atk = atk
                this.def = def
            }
            hit(target) {
                let damage = this.atk - target.def

                if (damage < 1) {
                    damage = 1
                }
                target.hp = target.hp - damage
                if (target.hp < 0) {
                    target.hp = 0
                }
                return damage
            }
            isAlive() {
                if (this.hp > 0) {
                    return true
                } else {
                    return false
                }
            }
        }

