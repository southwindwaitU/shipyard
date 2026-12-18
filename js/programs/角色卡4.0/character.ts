//角色类
export class Character {
            name:string
            hp:number
            atk:number
            def:number
            constructor(name:string, hp:number, atk:number, def:number) {
                this.name = name
                this.hp = hp
                this.atk = atk
                this.def = def
            }
            hit(target:Character):number {
                let damage:number = this.atk - target.def

                if (damage < 1) {
                    damage = 1
                }
                target.hp = target.hp - damage
                if (target.hp < 0) {
                    target.hp = 0
                }
                return damage
            }
            isAlive():boolean {
                if (this.hp > 0) {
                    return true
                } else {
                    return false
                }
            }
        }

