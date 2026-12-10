// Head amp gains of the ports, by who sets them: the CL5 sets its Rios' and OMNI's ('default'), an
// X32 its own inputs. One owner's update never drops another's ports.

export class OwnedValues {
  private by = new Map<string, Record<string, number>>()

  /** Sets one owner's values (an empty record removes them) and returns every owner's, merged. */
  set(owner: string, values: Record<string, number>): Record<string, number> {
    if (Object.keys(values).length) this.by.set(owner, values)
    else this.by.delete(owner)
    return Object.assign({}, ...this.by.values()) as Record<string, number>
  }
}
